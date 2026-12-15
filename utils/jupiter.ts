// The real sell, done from the phone. The swap transaction comes straight from Jupiter and goes straight back to
// Jupiter: Taillight's server never builds, sees or relays it, so even a compromised Taillight server cannot hand
// the wallet a swap that pays someone else. (The server's /api/exit only shows a quote next to our estimate.)
import { toBaseUnits } from './units'

export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const JUP = 'https://api.jup.ag/swap/v2'
const MAINNET_RPC = 'https://api.mainnet-beta.solana.com'

const decimalsCache = new Map<string, number>()

/** Token decimals, read from Solana mainnet by the phone itself. */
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
  if (typeof d !== 'number') throw new Error('Could not read the token decimals from Solana mainnet.')
  decimalsCache.set(mint, d)
  return d
}

export interface SellOrder {
  transaction: string
  requestId: string
  outUsd: number
}

/** A fresh Jupiter order for the whole position into USDC, with an unsigned transaction for this wallet. */
export async function sellOrder(mint: string, size: number, wallet: string): Promise<SellOrder> {
  const amount = toBaseUnits(size, await mintDecimals(mint))
  const q = new URLSearchParams({ inputMint: mint, outputMint: USDC_MINT, amount, taker: wallet })
  const r = await fetch(`${JUP}/order?${q}`, { headers: { accept: 'application/json' } })
  if (r.status === 429) throw new Error('Jupiter is busy, try again in a few seconds.')
  const j: any = await r.json().catch(() => ({}))
  if (!j?.transaction || !j?.requestId) {
    if (j?.errorMessage === 'Insufficient funds')
      throw new Error('This wallet does not hold that many tokens on Solana mainnet, so there is nothing to sell.')
    throw new Error(`No swap from Jupiter right now: ${String(j?.errorMessage ?? j?.error ?? r.status).slice(0, 120)}`)
  }
  return { transaction: String(j.transaction), requestId: String(j.requestId), outUsd: Number(j.outAmount) / 1e6 }
}

export interface SellResult {
  signature: string
  status: string
  explorer: string
  cluster: 'mainnet-beta'
}

/** Jupiter lands the wallet-signed swap. */
export async function executeSell(signedTransaction: string, requestId: string): Promise<SellResult> {
  const r = await fetch(`${JUP}/execute`, {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({ signedTransaction, requestId }),
  })
  const j: any = await r.json().catch(() => ({}))
  if (!j?.signature) throw new Error(`Jupiter could not land the swap: ${String(j?.error ?? r.status).slice(0, 160)}`)
  if (j.status && j.status !== 'Success')
    throw new Error(`The swap failed on mainnet: ${String(j.error ?? j.status).slice(0, 160)} (${j.signature})`)
  return {
    signature: String(j.signature),
    status: String(j.status ?? 'Success'),
    explorer: `https://explorer.solana.com/tx/${j.signature}`,
    cluster: 'mainnet-beta',
  }
}
