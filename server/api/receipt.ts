// POST /api/receipt  {wallet, kind: "entry"|"exit", token, pool, size, symbol, entryPriceUsd?}
//   -> a devnet memo transaction, fee paid and partially signed by our server, for the wallet to co-sign.
// The price written into the memo is fetched here from CoinGecko, not taken from the phone.
import { cg, HttpError } from '../lib/cg.js'
import { fail, json } from '../lib/http.js'
import { exitEstimate, isAddress, poolSnapshot } from '../lib/ride.js'
import { buildReceipt } from '../lib/solana.js'

const usd = (n: number) => (n >= 1 ? n.toFixed(2) : n.toPrecision(4))

export async function POST(req: Request): Promise<Response> {
  try {
    const b = (await req.json().catch(() => ({}))) as Record<string, any>
    const { wallet, kind, token, pool } = b
    const size = Number(b.size ?? 0)
    if (!isAddress(wallet) || !isAddress(token) || !isAddress(pool)) throw new HttpError(400, 'wallet, token and pool must be Solana addresses')
    if (kind !== 'entry' && kind !== 'exit') throw new HttpError(400, 'kind must be entry or exit')
    if (!Number.isFinite(size) || size <= 0 || size > 1e15) throw new HttpError(400, 'size must be a positive number of tokens')
    const symbol = String(b.symbol ?? '').replace(/[^A-Za-z0-9$._-]/g, '').slice(0, 16) || 'TOKEN'

    const r = await cg(`/onchain/networks/solana/pools/${pool}`, {}, 15_000)
    const s = poolSnapshot(r.body.data, token)
    const exit = exitEstimate(size, s.priceUsd, s.liquidityUsd)
    const at = new Date().toISOString().slice(0, 16) + 'Z'
    const src = r.source === 'coingecko' ? 'CoinGecko' : 'CoinGecko sample'
    let memo: string
    let pnlPct: number | null = null
    if (kind === 'entry') {
      memo = `Taillight ride start | ${size} ${symbol} @ $${usd(s.priceUsd)} | pool liq $${Math.round(s.liquidityUsd)} | exit est $${usd(exit.exitUsd)} | ${src} ${at}`
    } else {
      const entry = Number(b.entryPriceUsd)
      if (!Number.isFinite(entry) || entry <= 0) throw new HttpError(400, 'entryPriceUsd is required for an exit receipt')
      pnlPct = (s.priceUsd / entry - 1) * 100
      memo = `Taillight ride end | ${size} ${symbol} @ $${usd(s.priceUsd)} (entry $${usd(entry)}, ${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(2)}%) | exit est $${usd(exit.exitUsd)} | ${src} ${at}`
    }
    const built = await buildReceipt(wallet, memo)
    return json({ ...built, memo, priceUsd: s.priceUsd, liquidityUsd: s.liquidityUsd, exitUsd: exit.exitUsd, pnlPct, source: r.source })
  } catch (e) {
    return fail(e)
  }
}
