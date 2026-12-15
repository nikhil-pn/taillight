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
  /** On the current trend, the minutes until the stop or the target is reached (null when there is no clear trend). */
  trend?: { kind: 'stop' | 'target'; minutes: number } | null
  /** The biggest single sell of the token in the last 5 min (CoinGecko trades), sized against the pool. */
  bigSell5m?: { usd: number; pctOfPool: number; at: string; wallet: string; tx: string } | null
  /** Jupiter's quote for selling the whole position into USDC, when the server could get one. */
  jupiterOutUsd?: number | null
  jupiterRoute?: string | null
}

export interface RideAlarm {
  kind: 'target' | 'stop' | 'liquidity' | 'bigsell'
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
  setSize(size: number): boolean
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
  /** After a part sale: the ride keeps going with the tokens that are left. */
  setSize: (size: number) => native?.setSize(size) ?? false,
  isRunning: () => native?.isRunning() ?? false,
  getState(): RideState | null {
    const raw = native?.getState()
    return raw ? (JSON.parse(raw) as RideState) : null
  },
  clearState: () => native?.clearState() ?? false,
}
