// Replay: a real long-tail crash (recorded CoinGecko minute candles, fixtures/replay-crash.json) fed through the
// same snapshot shape the lock-screen service polls. One candle per poll. Labelled "replay" everywhere.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { exitEstimate } from './ride.js'

let rec: any
function recording(): any {
  rec ??= JSON.parse(readFileSync(join(process.cwd(), 'fixtures', 'replay-crash.json'), 'utf8'))
  return rec
}

export function replayInfo() {
  const r = recording()
  const first = r.candles[0]
  return {
    token: r.token as string,
    pool: r.pool as string,
    poolName: r.poolName as string,
    dex: r.dex as string,
    symbol: r.symbol as string,
    name: r.name as string,
    entryPriceUsd: Number(first.c),
    liquidityUsd: Number(r.liquidityUsd),
    candles: r.candles.length as number,
    from: new Date(first.t * 1000).toISOString(),
    to: new Date(r.candles[r.candles.length - 1].t * 1000).toISOString(),
    recordedFrom: r.recordedFrom as string,
  }
}

export function replaySnapshot(step: number, size: number) {
  const r = recording()
  const n = Number.isFinite(step) ? Math.floor(step) : 0
  const i = Math.max(0, Math.min(r.candles.length - 1, n))
  const c = r.candles[i]
  const back = r.candles[Math.max(0, i - 5)]
  const exit = exitEstimate(size, Number(c.c), Number(r.liquidityUsd))
  return {
    token: r.token,
    pool: r.pool,
    poolName: r.poolName,
    dex: r.dex,
    priceUsd: Number(c.c),
    liquidityUsd: Number(r.liquidityUsd),
    change5mPct: (Number(c.c) / Number(back.c) - 1) * 100,
    change1hPct: null,
    // Candles carry volume, not buy/sell counts.
    buys5m: 0,
    sells5m: 0,
    sellers5m: 0,
    volumeUsd1m: Number(c.v),
    markUsd: exit.markUsd,
    exitUsd: exit.exitUsd,
    impactPct: exit.impactPct,
    exitMethod: exit.method,
    source: 'replay' as const,
    replay: { step: i, of: r.candles.length, candleAt: new Date(c.t * 1000).toISOString(), done: i >= r.candles.length - 1 },
    fetchedAt: new Date(c.t * 1000).toISOString(),
    attribution: 'Data by CoinGecko API (recorded minute candles)',
  }
}
