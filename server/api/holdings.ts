// GET /api/holdings?wallet=  -> the SPL tokens this wallet holds on Solana mainnet (read-only RPC), valued with
// CoinGecko's onchain token prices, biggest first, so a ride can start from a real position instead of a typed size.
//
// Only the first 72 bytes of each token account are fetched (mint, owner, amount), so a wallet with thousands of
// token accounts costs a few MB, not the >512 MB a jsonParsed read of a whale wallet returns.
import { cg, HttpError } from '../lib/cg.js'
import { ATTRIBUTION, fail, json } from '../lib/http.js'
import { USDC_MINT } from '../lib/jup.js'
import { isAddress } from '../lib/ride.js'
import { MAINNET_RPC } from '../lib/solana.js'
import { decodeTokenAccount, uiAmount } from '../lib/units.js'

const PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb']
const STABLE = new Set([USDC_MINT, 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'])
/** At most this many distinct tokens are priced (three CoinGecko tokens/multi calls of 30). */
const MAX_PRICED = 90
/** ~80,000 token accounts at ~100 bytes each in the RPC answer. */
const MAX_RPC_BYTES = 8 * 1024 * 1024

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
    signal: AbortSignal.timeout(12_000),
  }).catch(() => {
    throw new HttpError(504, 'Solana mainnet RPC did not answer in time')
  })
  // Read at most MAX_RPC_BYTES. A wallet whose token accounts do not fit is not a wallet a person rides from
  // (exchange, AMM authority): say so instead of running the function out of memory.
  const reader = r.body!.getReader()
  const parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > MAX_RPC_BYTES) {
      await reader.cancel().catch(() => {})
      throw new HttpError(413, 'this wallet has too many token accounts to list on a phone (more than ~80,000)')
    }
    parts.push(value)
  }
  const j: any = (() => {
    try {
      return JSON.parse(Buffer.concat(parts).toString('utf8'))
    } catch {
      return {}
    }
  })()
  if (j.error || !j.result) throw new HttpError(502, `Solana mainnet RPC: ${String(j.error?.message ?? r.status).slice(0, 120)}`)
  return j.result
}

export async function GET(req: Request): Promise<Response> {
  try {
    const wallet = new URL(req.url).searchParams.get('wallet') ?? ''
    if (!isAddress(wallet)) throw new HttpError(400, 'wallet must be a Solana address')

    // 1. Raw balances per mint, 72 bytes per account.
    const raw = new Map<string, bigint>()
    let accounts = 0
    for (const programId of PROGRAMS) {
      const res = await rpc('getTokenAccountsByOwner', [
        wallet,
        { programId },
        { encoding: 'base64', dataSlice: { offset: 0, length: 72 }, commitment: 'confirmed' },
      ])
      for (const a of res.value ?? []) {
        accounts++
        const t = decodeTokenAccount(String(a?.account?.data?.[0] ?? ''))
        if (!t || t.amount === 0n || STABLE.has(t.mint)) continue
        raw.set(t.mint, (raw.get(t.mint) ?? 0n) + t.amount)
      }
    }
    // Raw amounts are not comparable across tokens before pricing; this cut only matters for wallets with
    // more than MAX_PRICED different tokens, and the response says when it happened.
    const mints = [...raw.keys()].sort((a, b) => (raw.get(b)! > raw.get(a)! ? 1 : -1)).slice(0, MAX_PRICED)

    // 2. Decimals from the mint accounts (byte 44 of the mint layout), one call for up to 100 mints.
    const decimals = new Map<string, number>()
    if (mints.length) {
      const res = await rpc('getMultipleAccounts', [mints, { encoding: 'base64', dataSlice: { offset: 44, length: 1 } }])
      res.value?.forEach((acc: any, i: number) => {
        const b = acc?.data?.[0] ? Buffer.from(String(acc.data[0]), 'base64') : null
        if (b?.length) decimals.set(mints[i], b[0])
      })
    }
    const list: Holding[] = mints
      .filter((m) => decimals.has(m))
      .map((m) => ({
        mint: m,
        amount: uiAmount(raw.get(m)!, decimals.get(m)!),
        decimals: decimals.get(m)!,
        symbol: null,
        name: null,
        imageUrl: null,
        priceUsd: null,
        valueUsd: null,
      }))

    // 3. Prices from CoinGecko, 30 tokens per call.
    let source: 'coingecko' | 'fixture' | 'unpriced' = 'unpriced'
    for (let i = 0; i < list.length; i += 30) {
      const chunk = list.slice(i, i + 30)
      try {
        const r = await cg(`/onchain/networks/solana/tokens/multi/${chunk.map((h) => h.mint).join(',')}`, {}, 30_000)
        for (const t of r.body?.data ?? []) {
          const a = t?.attributes ?? {}
          const h = chunk.find((x) => x.mint === a.address)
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
    return json(
      {
        wallet,
        cluster: 'mainnet-beta',
        holdings: list.slice(0, 30),
        tokenAccounts: accounts,
        distinctTokens: raw.size,
        truncated: raw.size > MAX_PRICED,
        source,
        attribution: ATTRIBUTION,
      },
      { cacheSeconds: 15 },
    )
  } catch (e) {
    return fail(e)
  }
}
