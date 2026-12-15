// POST /api/receipt  {wallet, kind: "entry"|"exit", token, pool, size, symbol, entrySignature?}
//   -> a devnet memo transaction, fee paid and partially signed by our server, for the wallet to co-sign.
// Every price written into a memo comes from CoinGecko or from the ride's start receipt on devnet, never from the
// phone: an exit receipt's entry price is read back from the start receipt (entrySignature).
import { cg, HttpError } from '../lib/cg.js'
import { fail, json, rateLimit } from '../lib/http.js'
import { exitEstimate, isAddress, poolSnapshot } from '../lib/ride.js'
import { buildReceipt, readEntryReceipt } from '../lib/solana.js'

const usd = (n: number) => (n >= 1 ? n.toFixed(2) : n.toPrecision(4))

export async function POST(req: Request): Promise<Response> {
  try {
    rateLimit(req, 'receipt', 12)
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
      memo = `Taillight ride start | ${size} ${symbol} @ $${usd(s.priceUsd)} | pool liq $${Math.round(s.liquidityUsd)} | exit est $${usd(exit.exitUsd)} | token ${token} | ${src} ${at}`
    } else if (typeof b.entrySignature === 'string' && b.entrySignature) {
      // entryPriceUsd from the phone is ignored on purpose: the entry price comes from the start receipt.
      const entry = await readEntryReceipt(b.entrySignature, wallet, token)
      pnlPct = (s.priceUsd / entry.priceUsd - 1) * 100
      memo = `Taillight ride end | ${size} ${symbol} @ $${usd(s.priceUsd)} (entry $${usd(entry.priceUsd)} from receipt ${b.entrySignature.slice(0, 8)}, ${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(2)}%) | exit est $${usd(exit.exitUsd)} | ${src} ${at}`
    } else {
      memo = `Taillight ride end | ${size} ${symbol} @ $${usd(s.priceUsd)} | no start receipt, so no P/L | exit est $${usd(exit.exitUsd)} | ${src} ${at}`
    }
    const built = await buildReceipt(wallet, memo)
    return json({ ...built, memo, priceUsd: s.priceUsd, liquidityUsd: s.liquidityUsd, exitUsd: exit.exitUsd, pnlPct, source: r.source })
  } catch (e) {
    return fail(e)
  }
}
