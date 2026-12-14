// Jupiter Swap API V2 (mainnet). Used for the real Exit: a quote for the rider's exact size into USDC, and,
// when the wallet holds the tokens, an unsigned swap transaction the wallet signs on the phone. Keyless
// (0.5 req/s), so quotes are cached briefly. JUPITER_API_KEY (optional, server only) raises the limit.
import { HttpError } from './cg.js'
import { MAINNET_RPC } from './solana.js'
import { toBaseUnits } from './units.js'

export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const BASE = 'https://api.jup.ag/swap/v2'

function headers(): Record<string, string> {
  const h: Record<string, string> = { accept: 'application/json' }
  if (process.env.JUPITER_API_KEY) h['x-api-key'] = process.env.JUPITER_API_KEY
  return h
}

const decimalsCache = new Map<string, number>()
export async function mintDecimals(mint: string): Promise<number> {
  if (mint === USDC_MINT) return 6
  const hit = decimalsCache.get(mint)
  if (hit !== undefined) return hit
  const r = await fetch(MAINNET_RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getTokenSupply', params: [mint] }),
  })
  const j: any = await r.json().catch(() => ({}))
  const d = j?.result?.value?.decimals
  if (typeof d !== 'number') throw new HttpError(502, 'could not read the token decimals from Solana mainnet')
  decimalsCache.set(mint, d)
  return d
}

export interface ExitOrder {
  outUsd: number
  outAmount: string
  priceImpactPct: number
  route: string[]
  router: string | null
  transaction: string | null
  requestId: string | null
  /** Why there is no transaction (e.g. the wallet does not hold the tokens on mainnet). */
  note: string | null
  fetchedAt: string
}

const orderCache = new Map<string, { at: number; value: ExitOrder }>()

export async function exitOrder(mint: string, size: number, taker?: string): Promise<ExitOrder> {
  if (mint === USDC_MINT) throw new HttpError(400, 'this ride is already USDC')
  const decimals = await mintDecimals(mint)
  const amount = toBaseUnits(size, decimals)
  if (amount === '0') throw new HttpError(400, 'size is below one base unit of this token')
  const key = `${mint}:${amount}:${taker ?? ''}`
  const hit = orderCache.get(key)
  // Quotes without a taker are shared for 10 s; orders with a transaction are never reused.
  if (hit && !taker && Date.now() - hit.at < 10_000) return hit.value

  const q = new URLSearchParams({ inputMint: mint, outputMint: USDC_MINT, amount })
  if (taker) q.set('taker', taker)
  const r = await fetch(`${BASE}/order?${q}`, { headers: headers() })
  const j: any = await r.json().catch(() => ({}))
  if (r.status === 429) throw new HttpError(429, 'Jupiter is rate limiting quotes, try again in a few seconds')
  if (!j?.outAmount) throw new HttpError(502, `Jupiter has no route for this token: ${String(j?.error ?? r.status).slice(0, 120)}`)

  const value: ExitOrder = {
    outUsd: Number(j.outAmount) / 1e6,
    outAmount: String(j.outAmount),
    priceImpactPct: Number(j.priceImpactPct ?? 0) * 100,
    route: [...new Set<string>((j.routePlan ?? []).map((p: any) => p?.swapInfo?.label).filter(Boolean))],
    router: j.router ?? null,
    transaction: j.transaction ? String(j.transaction) : null,
    requestId: j.requestId ? String(j.requestId) : null,
    note: j.transaction
      ? null
      : taker
        ? j.errorMessage === 'Insufficient funds'
          ? 'This wallet does not hold that many tokens on Solana mainnet, so there is nothing to sell. The quote is still real.'
          : `No swap transaction: ${String(j.errorMessage ?? j.error ?? 'unknown').slice(0, 120)}`
        : 'Quote only (no wallet given).',
    fetchedAt: new Date().toISOString(),
  }
  if (!taker) orderCache.set(key, { at: Date.now(), value })
  return value
}

export async function executeOrder(signedTransaction: string, requestId: string): Promise<{ signature: string; status: string }> {
  const r = await fetch(`${BASE}/execute`, {
    method: 'POST',
    headers: { ...headers(), 'content-type': 'application/json' },
    body: JSON.stringify({ signedTransaction, requestId }),
  })
  const j: any = await r.json().catch(() => ({}))
  if (!j?.signature) throw new HttpError(502, `Jupiter could not land the swap: ${String(j?.error ?? r.status).slice(0, 160)}`)
  if (j.status && j.status !== 'Success') throw new HttpError(502, `swap failed on mainnet: ${String(j.error ?? j.status).slice(0, 160)} (${j.signature})`)
  return { signature: String(j.signature), status: String(j.status ?? 'Success') }
}
