// JS side of the native ride service (modules/taillight-live/android). Android only.
import { Platform } from 'react-native'
import { requireOptionalNativeModule } from 'expo'

export interface RideConfig {
  rideId: string
  apiBase: string
  token: string
  pool: string
  symbol: string
  size: number
  entryPriceUsd: number
  entryLiquidityUsd: number
  targetPct: number
  stopPct: number
  liqDropPct: number
  intervalSec: number
  maxMinutes: number
  startedAt: number
  /** Replay a recorded real crash (one recorded minute per tick) instead of polling live data. */
  replay?: boolean
}

export interface RideSnapshot {
  priceUsd: number
  liquidityUsd: number
  exitUsd: number
  markUsd: number
  impactPct: number
  buys5m: number
  sells5m: number
  pnlPct: number
  liqDropPct: number
  source: 'coingecko' | 'fixture' | 'replay'
  fetchedAt: string
  at: number
}

export interface RideAlarm {
  kind: 'target' | 'stop' | 'liquidity'
  at: number
  priceUsd: number
  liquidityUsd: number
  pnlPct: number
  exitUsd: number
}

export interface RideState {
  config: RideConfig
  status: 'live' | 'ended' | 'timed out'
  last?: RideSnapshot
  fired: RideAlarm[]
  ticks: number
  lastError?: string
  endedAt?: number
}

interface NativeModule {
  start(config: string): boolean
  stop(): boolean
  refresh(): boolean
  testAlarm(): boolean
  isRunning(): boolean
  getState(): string | null
  clearState(): boolean
}

const native = Platform.OS === 'android' ? requireOptionalNativeModule<NativeModule>('TaillightLive') : null

export const TaillightLive = {
  available: !!native,
  start(config: RideConfig) {
    if (!native) throw new Error('The lock-screen ride needs the Android build of Taillight')
    return native.start(JSON.stringify(config))
  },
  stop: () => native?.stop() ?? false,
  refresh: () => native?.refresh() ?? false,
  /** Posts one alarm notification marked as a test, so the alarm can be seen without waiting for the market. */
  testAlarm: () => native?.testAlarm() ?? false,
  isRunning: () => native?.isRunning() ?? false,
  getState(): RideState | null {
    const raw = native?.getState()
    return raw ? (JSON.parse(raw) as RideState) : null
  },
  clearState: () => native?.clearState() ?? false,
}
