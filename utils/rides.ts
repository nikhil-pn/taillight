// Ride history, kept on the phone only (AsyncStorage). Nothing about a ride is sent anywhere except the
// receipt memo the rider signs.
import AsyncStorage from '@react-native-async-storage/async-storage'

export interface Receipt {
  signature: string
  explorer: string
  memo: string
}

export interface Ride {
  id: string
  wallet: string
  token: string
  pool: string
  poolName: string
  symbol: string
  name: string
  imageUrl: string | null
  size: number
  entryPriceUsd: number
  entryLiquidityUsd: number
  entryExitUsd: number
  targetPct: number
  stopPct: number
  liqDropPct: number
  intervalSec: number
  startedAt: number
  entryReceipt: Receipt | null
  // Filled when the ride ends.
  endedAt?: number
  exitPriceUsd?: number
  exitUsd?: number
  pnlPct?: number
  exitReceipt?: Receipt | null
  /** Set when the rider sold on mainnet through Jupiter from the exit screen. */
  swap?: { signature: string; explorer: string; outUsd: number }
  /** Part sales ("Sell half") made while the ride stayed open. */
  sales?: { signature: string; explorer: string; outUsd: number; size: number; at: number }[]
  alarms?: { kind: string; at: number; pnlPct: number }[]
  source: 'coingecko' | 'fixture' | 'replay'
  /** A replay of a recorded real crash: no wallet, no receipts, no sale. */
  replay?: boolean
}

const KEY = 'taillight.rides.v1'

export async function loadRides(): Promise<Ride[]> {
  const raw = await AsyncStorage.getItem(KEY)
  return raw ? (JSON.parse(raw) as Ride[]) : []
}

export async function saveRide(ride: Ride): Promise<void> {
  const rides = await loadRides()
  const i = rides.findIndex((r) => r.id === ride.id)
  if (i >= 0) rides[i] = ride
  else rides.unshift(ride)
  await AsyncStorage.setItem(KEY, JSON.stringify(rides.slice(0, 100)))
}

export async function currentRide(): Promise<Ride | undefined> {
  return (await loadRides()).find((r) => !r.endedAt)
}

export function newRideId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}
