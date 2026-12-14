// GET /api/chart?pool=<pool>&token=<mint> -> last 60 one-minute candles from CoinGecko pool OHLCV.
import { cg, HttpError } from '../lib/cg.js'
import { ATTRIBUTION, fail, json } from '../lib/http.js'
import { isAddress } from '../lib/ride.js'

export async function GET(req: Request): Promise<Response> {
  try {
    const q = new URL(req.url).searchParams
    const pool = q.get('pool')
    const token = q.get('token')
    if (!isAddress(pool) || !isAddress(token)) throw new HttpError(400, 'pool and token must be Solana addresses')
    const r = await cg(`/onchain/networks/solana/pools/${pool}/ohlcv/minute`, { aggregate: '1', limit: '60', token }, 30_000)
    const list: number[][] = r.body.data?.attributes?.ohlcv_list ?? []
    const candles = list
      .map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v }))
      .sort((a, b) => a.t - b.t)
    return json({ pool, token, candles, source: r.source, fetchedAt: r.fetchedAt, attribution: ATTRIBUTION }, { cacheSeconds: 30 })
  } catch (e) {
    return fail(e)
  }
}
