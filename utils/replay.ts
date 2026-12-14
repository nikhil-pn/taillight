// Replay a real long-tail crash through the live-ride engine: same foreground service, same lock-screen
// notification, same alarms. The prices are recorded CoinGecko minute candles (server/fixtures/replay-crash.json).
import { AppConfig } from '@/constants/app-config'
import { TaillightLive } from '@/modules/taillight-live'
import { currentRide, newRideId, Ride, saveRide } from '@/utils/rides'

export interface ReplayInfo {
  token: string
  pool: string
  poolName: string
  symbol: string
  name: string
  entryPriceUsd: number
  liquidityUsd: number
  candles: number
  from: string
  to: string
}

export async function fetchReplayInfo(): Promise<ReplayInfo> {
  const r = await fetch(`${AppConfig.apiBase}/api/snapshot?replay=info`)
  if (!r.ok) throw new Error('Cannot load the replay from the Taillight server.')
  return (await r.json()) as ReplayInfo
}

/** Starts the replay ride. Stop at -5% and target +10%, one recorded minute every 4 seconds. */
export async function startReplay(info: ReplayInfo): Promise<Ride> {
  if (await currentRide()) throw new Error('You already have a ride open. End it first.')
  const size = Math.round(100 / info.entryPriceUsd) // a $100 position at the first recorded price
  const ride: Ride = {
    id: newRideId(),
    wallet: '',
    token: info.token,
    pool: info.pool,
    poolName: info.poolName,
    symbol: info.symbol,
    name: info.name,
    imageUrl: null,
    size,
    entryPriceUsd: info.entryPriceUsd,
    entryLiquidityUsd: info.liquidityUsd,
    entryExitUsd: 0,
    targetPct: 10,
    stopPct: 5,
    liqDropPct: 0,
    intervalSec: 4,
    startedAt: Date.now(),
    entryReceipt: null,
    source: 'replay',
    replay: true,
  }
  await saveRide(ride)
  TaillightLive.start(replayConfig(ride))
  return ride
}

export function replayConfig(ride: Ride) {
  return {
    rideId: ride.id,
    apiBase: AppConfig.apiBase,
    token: ride.token,
    pool: ride.pool,
    symbol: ride.symbol,
    size: ride.size,
    entryPriceUsd: ride.entryPriceUsd,
    entryLiquidityUsd: ride.entryLiquidityUsd,
    targetPct: ride.targetPct,
    stopPct: ride.stopPct,
    liqDropPct: ride.liqDropPct,
    intervalSec: ride.intervalSec,
    maxMinutes: 15,
    startedAt: ride.startedAt,
    replay: true,
  }
}
