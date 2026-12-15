// Pure functions: turn CoinGecko onchain pool data into the numbers a ride shows. No imports on purpose
// (unit-tested with node --test).

export interface PoolSnapshot {
  pool: string
  poolName: string
  dex: string
  token: string
  side: 'base' | 'quote'
  priceUsd: number
  liquidityUsd: number
  volume24hUsd: number
  change: { m5: number | null; h1: number | null; h24: number | null }
  buys5m: number
  sells5m: number
  sellers5m: number
  buys1h: number
  sells1h: number
}

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''))
  return Number.isFinite(n) ? n : 0
}
const numOrNull = (v: unknown): number | null => {
  const n = parseFloat(String(v ?? ''))
  return Number.isFinite(n) ? n : null
}

/** Read one CoinGecko onchain pool object (`/onchain/networks/solana/pools/{p}` data) for a given token. */
export function poolSnapshot(pool: any, token: string): PoolSnapshot {
  const a = pool?.attributes ?? {}
  const rel = pool?.relationships ?? {}
  const baseId: string = rel.base_token?.data?.id ?? ''
  const side: 'base' | 'quote' = baseId === `solana_${token}` || !rel.quote_token ? 'base' : 'quote'
  const tx5 = a.transactions?.m5 ?? {}
  const tx1h = a.transactions?.h1 ?? {}
  const pc = a.price_change_percentage ?? {}
  return {
    pool: a.address,
    poolName: a.name ?? '',
    dex: rel.dex?.data?.id ?? '',
    token,
    side,
    priceUsd: num(side === 'base' ? a.base_token_price_usd : a.quote_token_price_usd),
    liquidityUsd: num(a.reserve_in_usd),
    volume24hUsd: num(a.volume_usd?.h24),
    // price_change_percentage is for the base token; it does not apply to the quote side.
    change: side === 'base' ? { m5: numOrNull(pc.m5), h1: numOrNull(pc.h1), h24: numOrNull(pc.h24) } : { m5: null, h1: null, h24: null },
    // A "sell" in CoinGecko's pool transactions is a sell of the base token.
    buys5m: num(side === 'base' ? tx5.buys : tx5.sells),
    sells5m: num(side === 'base' ? tx5.sells : tx5.buys),
    sellers5m: num(side === 'base' ? tx5.sellers : tx5.buyers),
    buys1h: num(side === 'base' ? tx1h.buys : tx1h.sells),
    sells1h: num(side === 'base' ? tx1h.sells : tx1h.buys),
  }
}

export interface ExitEstimate {
  /** What the position is worth at the CoinGecko price, before any price impact. */
  markUsd: number
  /** What selling it all into this one pool would return. OUR calculation, not a CoinGecko field. */
  exitUsd: number
  impactPct: number
  method: string
}

/**
 * Estimate the proceeds of selling `sizeTokens` into one pool, treating it as a constant-product (x*y=k) pool
 * with half its USD reserve on each side, minus a 0.25% swap fee. Concentrated-liquidity pools can be deeper
 * or shallower near the price, so this is labelled as an estimate everywhere it is shown.
 */
export function exitEstimate(sizeTokens: number, priceUsd: number, liquidityUsd: number, feePct = 0.25): ExitEstimate {
  const markUsd = Math.max(0, sizeTokens) * Math.max(0, priceUsd)
  const half = liquidityUsd / 2
  let exitUsd = 0
  if (markUsd > 0 && half > 0) exitUsd = ((half * markUsd) / (half + markUsd)) * (1 - feePct / 100)
  const impactPct = markUsd > 0 ? (1 - exitUsd / markUsd) * 100 : 0
  return { markUsd, exitUsd, impactPct, method: 'x*y=k on the pool reserve (CoinGecko reserve_in_usd), 0.25% fee' }
}

/** Pick the deepest pool from a `/tokens/{a}?include=top_pools` response. */
export function deepestPool(tokenResponse: any): any | undefined {
  const pools: any[] = (tokenResponse?.included ?? []).filter((x: any) => x.type === 'pool')
  return pools.sort((a, b) => num(b.attributes?.reserve_in_usd) - num(a.attributes?.reserve_in_usd))[0]
}

/** Summarise `/tokens/{a}/info` into the few lines a ride shows at start. Values are passed through, not judged. */
export function securityLines(info: any): { gtScore: number | null; mintAuthority: string; freezeAuthority: string; honeypot: string; holders: number | null; top10Pct: number | null; verified: boolean } {
  const a = info?.data?.attributes ?? {}
  return {
    gtScore: numOrNull(a.gt_score),
    mintAuthority: String(a.mint_authority ?? 'unknown'),
    freezeAuthority: String(a.freeze_authority ?? 'unknown'),
    honeypot: String(a.is_honeypot ?? 'unknown'),
    holders: numOrNull(a.holders?.count),
    top10Pct: numOrNull(a.holders?.distribution_percentage?.top_10),
    verified: a.gt_verified === true,
  }
}

export function isAddress(s: unknown): s is string {
  return typeof s === 'string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)
}

export interface BigSell {
  usd: number
  pctOfPool: number
  at: string
  wallet: string
  tx: string
}

/**
 * The biggest single sell of the ride's token in the last `windowMin` minutes, from CoinGecko's
 * pools/{pool}/trades. A sell is a trade whose from_token is the token. Its size is shown against the pool's
 * liquidity, because one wallet dumping 3% of the pool moves a thin long-tail price more than any chart line.
 */
export function biggestSell(trades: any[], token: string, liquidityUsd: number, nowMs: number, windowMin = 5): BigSell | null {
  let best: BigSell | null = null
  for (const t of trades ?? []) {
    const a = t?.attributes
    if (!a || a.from_token_address !== token) continue
    const at = Date.parse(a.block_timestamp)
    if (!Number.isFinite(at) || nowMs - at > windowMin * 60_000 || at - nowMs > 60_000) continue
    const usd = Number(a.volume_in_usd)
    if (!Number.isFinite(usd) || usd <= 0) continue
    if (!best || usd > best.usd) {
      best = {
        usd,
        pctOfPool: liquidityUsd > 0 ? (usd / liquidityUsd) * 100 : 0,
        at: a.block_timestamp,
        wallet: String(a.tx_from_address ?? ''),
        tx: String(a.tx_hash ?? ''),
      }
    }
  }
  return best
}
