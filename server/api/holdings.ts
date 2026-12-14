// GET /api/holdings?wallet=  -> the SPL tokens this wallet holds on Solana mainnet (read-only RPC), valued with
// CoinGecko's onchain token prices, biggest first, so a ride can start from a real position instead of a typed size.
import { cg, HttpError } from '../lib/cg.js'
import { ATTRIBUTION, fail, json } from '../lib/http.js'
import { USDC_MINT } from '../lib/jup.js'
import { isAddress } from '../lib/ride.js'
import { MAINNET_RPC } from '../lib/solana.js'

const PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb']
const STABLE = new Set([USDC_MINT, 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'])

interface Holding {
  mint: string
  amount: number
  decimals: number
  symbol: string | null
  name: string | null
  imageUrl: string | null
  priceUsd: number | null
  valueUsd: number | null
}

async function rpc(method: string, params: unknown[]): Promise<any> {
  const r = await fetch(MAINNET_RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(10_000),
  })
  const j: any = await r.json().catch(() => ({}))
  if (j.error || !j.result) throw new HttpError(502, `Solana mainnet RPC: ${String(j.error?.message ?? r.status).slice(0, 120)}`)
  return j.result
}

export async function GET(req: Request): Promise<Response> {
  try {
    const wallet = new URL(req.url).searchParams.get('wallet') ?? ''
    if (!isAddress(wallet)) throw new HttpError(400, 'wallet must be a Solana address')
    const byMint = new Map<string, Holding>()
    for (const programId of PROGRAMS) {
      const res = await rpc('getTokenAccountsByOwner', [wallet, { programId }, { encoding: 'jsonParsed', commitment: 'confirmed' }])
      for (const a of res.value ?? []) {
        const info = a?.account?.data?.parsed?.info
        const amt = Number(info?.tokenAmount?.uiAmountString ?? 0)
        if (!info?.mint || !(amt > 0) || STABLE.has(info.mint)) continue
        const prev = byMint.get(info.mint)
        byMint.set(info.mint, {
          mint: info.mint,
          amount: (prev?.amount ?? 0) + amt,
          decimals: Number(info.tokenAmount.decimals ?? 0),
          symbol: null,
          name: null,
          imageUrl: null,
          priceUsd: null,
          valueUsd: null,
        })
      }
    }
    const list = [...byMint.values()].sort((a, b) => b.amount - a.amount).slice(0, 30) // tokens/multi takes up to 30
    let source: 'coingecko' | 'fixture' | 'unpriced' = 'unpriced'
    if (list.length) {
      try {
        const r = await cg(`/onchain/networks/solana/tokens/multi/${list.map((h) => h.mint).join(',')}`, {}, 30_000)
        for (const t of r.body?.data ?? []) {
          const a = t?.attributes ?? {}
          const h = list.find((x) => x.mint === a.address)
          if (!h) continue
          h.symbol = a.symbol ?? null
          h.name = a.name ?? null
          h.imageUrl = a.image_url && a.image_url !== 'missing.png' ? a.image_url : null
          const p = Number(a.price_usd)
          if (p > 0) {
            h.priceUsd = p
            h.valueUsd = p * h.amount
          }
        }
        source = r.source
      } catch {
        // Fixture mode has no recording for an arbitrary wallet: show balances without a value.
      }
    }
    list.sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1))
    return json({ wallet, cluster: 'mainnet-beta', holdings: list, source, attribution: ATTRIBUTION }, { cacheSeconds: 15 })
  } catch (e) {
    return fail(e)
  }
}
