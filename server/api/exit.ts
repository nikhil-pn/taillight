// GET  /api/exit?token=&size=&wallet=   -> Jupiter quote for selling the whole ride into USDC on mainnet, and an
//                                          unsigned swap transaction when the wallet actually holds the tokens.
// POST /api/exit {signedTransaction, requestId} -> Jupiter lands the wallet-signed swap; returns the signature.
// Nothing here can move funds without the rider's own wallet signature on the phone.
import { HttpError } from '../lib/cg.js'
import { fail, json } from '../lib/http.js'
import { executeOrder, exitOrder } from '../lib/jup.js'
import { isAddress } from '../lib/ride.js'

export async function GET(req: Request): Promise<Response> {
  try {
    const u = new URL(req.url)
    const token = u.searchParams.get('token') ?? ''
    const wallet = u.searchParams.get('wallet') ?? undefined
    const size = Number(u.searchParams.get('size'))
    if (!isAddress(token)) throw new HttpError(400, 'token must be a Solana address')
    if (wallet !== undefined && !isAddress(wallet)) throw new HttpError(400, 'wallet must be a Solana address')
    if (!Number.isFinite(size) || size <= 0 || size > 1e15) throw new HttpError(400, 'size must be a positive number of tokens')
    const order = await exitOrder(token, size, wallet)
    return json({ ...order, cluster: 'mainnet-beta', venue: 'Jupiter' })
  } catch (e) {
    return fail(e)
  }
}

export async function POST(req: Request): Promise<Response> {
  try {
    const b = (await req.json().catch(() => ({}))) as Record<string, any>
    if (typeof b.signedTransaction !== 'string' || b.signedTransaction.length > 4000) throw new HttpError(400, 'signedTransaction (base64) is required')
    if (typeof b.requestId !== 'string' || b.requestId.length > 100) throw new HttpError(400, 'requestId is required')
    const r = await executeOrder(b.signedTransaction, b.requestId)
    return json({ ...r, explorer: `https://explorer.solana.com/tx/${r.signature}`, cluster: 'mainnet-beta' })
  } catch (e) {
    return fail(e)
  }
}
