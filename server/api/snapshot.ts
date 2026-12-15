// GET /api/snapshot?token=<mint>&pool=<pool>&size=<tokens>[&quote=1]  (quote=1 adds a Jupiter sell quote)
// What the lock-screen notification polls (from native Android code, every 30 s). One CoinGecko call, cached ~15 s.
import { cg, HttpError } from '../lib/cg.js'
import { exitOrder } from '../lib/jup.js'
import { ATTRIBUTION, fail, json } from '../lib/http.js'
import { biggestSell, exitEstimate, isAddress, poolSnapshot } from '../lib/ride.js'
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
    const wantQuote = q.get('quote') === '1' && size > 0
    const [r, jup, trades] = await Promise.all([
      cg(`/onchain/networks/solana/pools/${pool}`, {}, 15_000),
      // The real sell price for this exact size, so the lock screen and the alarm can say what a sale pays,
      // not only our pool estimate. Never blocks the snapshot for more than 3.5 s; failure just leaves it out.
      wantQuote
        ? Promise.race([exitOrder(token, size).catch(() => null), new Promise<null>((ok) => setTimeout(() => ok(null), 3_500))])
        : Promise.resolve(null),
      // Trades of $100 or more in this pool (CoinGecko returns the last 300 in 24 h), for the "biggest sell" line
      // and the big-sell alarm. Optional: the ride never fails because of it.
      wantQuote
        ? cg(`/onchain/networks/solana/pools/${pool}/trades`, { trade_volume_in_usd_greater_than: '100' }, 30_000).catch(() => null)
        : Promise.resolve(null),
    ])
    const s = poolSnapshot(r.body.data, token)
    const exit = exitEstimate(size, s.priceUsd, s.liquidityUsd)
    return json(
      {
        bigSell5m: trades ? biggestSell(trades.body?.data, token, s.liquidityUsd, Date.now()) : null,
        jupiterOutUsd: jup?.outUsd ?? null,
        jupiterRoute: jup?.route?.slice(0, 2).join(', ') || null,
        jupiterImpactPct: jup ? Math.abs(jup.priceImpactPct) : null,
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
