// Calls to the Taillight proxy. The proxy is the only thing that talks to CoinGecko (it holds the key).
import { AppConfig } from '@/constants/app-config'

export type Source = 'coingecko' | 'fixture'

export interface Attribution {
  text: string
  url: string
  onchain: string
  onchainUrl: string
}

export interface TrendingPool {
  token: string
  pool: string
  symbol: string
  name: string
  imageUrl: string | null
  poolName: string
  dex: string
  priceUsd: number
  liquidityUsd: number
  volume24hUsd: number
  change: { m5: number | null; h1: number | null; h24: number | null }
  buys5m: number
  sells5m: number
  poolCreatedAt: string | null
}

export interface PoolSnapshot {
  pool: string
  poolName: string
  dex: string
  token: string
  side: 'base' | 'quote'
  priceUsd: number
  liquidityUsd: number
  volume24hUsd: number
  change: { m5: number | null; h1: number | null; h24: number | null }
  buys5m: number
  sells5m: number
  sellers5m: number
  buys1h: number
  sells1h: number
}

export interface Security {
  gtScore: number | null
  mintAuthority: string
  freezeAuthority: string
  honeypot: string
  holders: number | null
  top10Pct: number | null
  verified: boolean
}

export interface TokenView {
  token: {
    address: string
    name: string
    symbol: string
    decimals: number | null
    imageUrl: string | null
    priceUsd: number
    totalLiquidityUsd: number
    coingeckoId: string | null
  }
  pool: PoolSnapshot
  poolCount: number
  security: Security | null
  source: Source
  fetchedAt: string
  attribution: Attribution
}

export interface Snapshot {
  token: string
  pool: string
  poolName: string
  dex: string
  priceUsd: number
  liquidityUsd: number
  change5mPct: number | null
  change1hPct: number | null
  buys5m: number
  sells5m: number
  markUsd: number
  exitUsd: number
  impactPct: number
  exitMethod: string
  source: Source
  fetchedAt: string
}

export interface Candle {
  t: number
  o: number
  h: number
  l: number
  c: number
  v: number
}

export interface ReceiptDraft {
  transaction: string
  feePayer: string
  memo: string
  priceUsd: number
  liquidityUsd: number
  exitUsd: number
  pnlPct: number | null
  source: Source
}

export interface ReceiptResult {
  signature: string
  memo: string
  explorer: string
  cluster: 'devnet'
}

export interface ExitOrder {
  outUsd: number
  outAmount: string
  priceImpactPct: number
  route: string[]
  router: string | null
  transaction: string | null
  requestId: string | null
  note: string | null
  fetchedAt: string
  cluster: 'mainnet-beta'
  venue: 'Jupiter'
}

export interface SwapResult {
  signature: string
  status: string
  explorer: string
  cluster: 'mainnet-beta'
}

export interface Holding {
  mint: string
  amount: number
  decimals: number
  symbol: string | null
  name: string | null
  imageUrl: string | null
  priceUsd: number | null
  valueUsd: number | null
}

export interface SeekerCheck {
  wallet: string
  genesis: boolean
  mint: string | null
  memberNumber: string | null
  perk: string | null
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${AppConfig.apiBase}${path}`, {
      ...init,
      headers: { accept: 'application/json', 'content-type': 'application/json', ...(init?.headers ?? {}) },
    })
  } catch {
    throw new Error('Cannot reach the Taillight server. Check your connection.')
  }
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body?.error ?? `Server error ${res.status}`)
  return body as T
}

export const api = {
  trending: () =>
    call<{ pools: TrendingPool[]; source: Source; fetchedAt: string; attribution: Attribution }>('/api/trending'),
  token: (address: string) => call<TokenView>(`/api/token?address=${encodeURIComponent(address)}`),
  snapshot: (token: string, pool: string, size: number) =>
    call<Snapshot>(`/api/snapshot?token=${token}&pool=${pool}&size=${encodeURIComponent(String(size))}`),
  chart: (pool: string, token: string) =>
    call<{ candles: Candle[]; source: Source }>(`/api/chart?pool=${pool}&token=${token}`),
  receipt: (body: {
    wallet: string
    kind: 'entry' | 'exit'
    token: string
    pool: string
    size: number
    symbol: string
    entryPriceUsd?: number
  }) => call<ReceiptDraft>('/api/receipt', { method: 'POST', body: JSON.stringify(body) }),
  submit: (transaction: string) =>
    call<ReceiptResult>('/api/submit', { method: 'POST', body: JSON.stringify({ transaction }) }),
  exitOrder: (token: string, size: number, wallet?: string) =>
    call<ExitOrder>(
      `/api/exit?token=${token}&size=${encodeURIComponent(String(size))}${wallet ? `&wallet=${wallet}` : ''}`,
    ),
  exitExecute: (signedTransaction: string, requestId: string) =>
    call<SwapResult>('/api/exit', { method: 'POST', body: JSON.stringify({ signedTransaction, requestId }) }),
  holdings: (wallet: string) =>
    call<{ wallet: string; holdings: Holding[]; source: Source | 'unpriced' }>(`/api/holdings?wallet=${wallet}`),
  seeker: (wallet: string) => call<SeekerCheck>(`/api/seeker?wallet=${wallet}`),
}
