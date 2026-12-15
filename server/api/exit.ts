// GET  /api/exit?token=&size=&wallet=   -> Jupiter quote for selling the whole ride into USDC on mainnet, and an
//                                          unsigned swap transaction when the wallet actually holds the tokens.
// The sale itself never passes through this server: the phone asks Jupiter for the swap, the wallet signs it,
// and the phone sends it back to Jupiter (utils/jupiter.ts). This route only shows a quote and our estimate.
import { HttpError } from '../lib/cg.js'
import { fail, json } from '../lib/http.js'
import { exitOrder } from '../lib/jup.js'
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
