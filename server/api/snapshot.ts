// GET /api/snapshot?token=<mint>&pool=<pool>&size=<tokens>
// What the lock-screen notification polls (from native Android code, every 30 s). One CoinGecko call, cached ~15 s.
import { cg, HttpError } from '../lib/cg.js'
import { ATTRIBUTION, fail, json } from '../lib/http.js'
import { exitEstimate, isAddress, poolSnapshot } from '../lib/ride.js'
import { replayInfo, replaySnapshot } from '../lib/replay.js'

export async function GET(req: Request): Promise<Response> {
  try {
    const q = new URL(req.url).searchParams
    if (q.has('replay')) {
      // GET /api/snapshot?replay=info  or  ?replay=1&step=<n>&size=<tokens>
      if (q.get('replay') === 'info') return json(replayInfo(), { cacheSeconds: 300 })
      const size = Number(q.get('size') ?? '0')
      if (!Number.isFinite(size) || size < 0) throw new HttpError(400, 'size must be a positive number of tokens')
      return json(replaySnapshot(Number(q.get('step') ?? 0), size))
    }
    const token = q.get('token')
    const pool = q.get('pool')
    const size = Number(q.get('size') ?? '0')
    if (!isAddress(token) || !isAddress(pool)) throw new HttpError(400, 'token and pool must be Solana addresses')
    if (!Number.isFinite(size) || size < 0) throw new HttpError(400, 'size must be a positive number of tokens')
    const r = await cg(`/onchain/networks/solana/pools/${pool}`, {}, 15_000)
    const s = poolSnapshot(r.body.data, token)
    const exit = exitEstimate(size, s.priceUsd, s.liquidityUsd)
    return json(
      {
        token,
        pool,
        poolName: s.poolName,
        dex: s.dex,
        priceUsd: s.priceUsd,
        liquidityUsd: s.liquidityUsd,
        change5mPct: s.change.m5,
        change1hPct: s.change.h1,
        buys5m: s.buys5m,
        sells5m: s.sells5m,
        sellers5m: s.sellers5m,
        markUsd: exit.markUsd,
        exitUsd: exit.exitUsd,
        impactPct: exit.impactPct,
        exitMethod: exit.method,
        source: r.source,
        fetchedAt: r.fetchedAt,
        attribution: ATTRIBUTION.text,
      },
      { cacheSeconds: 15 },
    )
  } catch (e) {
    return fail(e)
  }
}
