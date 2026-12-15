// CoinGecko API client. The key lives only here, on the server: the APK never sees it.
//
// Key modes (first match wins):
//   COINGECKO_PRO_KEY   -> https://pro-api.coingecko.com/api/v3   header x-cg-pro-api-key   (Analyst plan, optional)
//   COINGECKO_DEMO_KEY  -> https://api.coingecko.com/api/v3       header x-cg-demo-api-key  (free Demo plan)
//   neither             -> FIXTURE mode: real CoinGecko onchain responses recorded once (see fixtures/RECORDED_AT),
//                          returned with source "fixture" so the app can say so on screen. Never a loop of keyless calls.
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

export type DataSource = 'coingecko' | 'fixture'

export interface CgResult<T = any> {
  body: T
  source: DataSource
  fetchedAt: string
}

const FIXTURE_DIR = join(process.cwd(), 'fixtures')

// Only these onchain paths may be requested. Anything else is refused before it reaches CoinGecko.
const ALLOW = [
  /^\/onchain\/networks\/solana\/trending_pools$/,
  /^\/onchain\/networks\/solana\/pools\/[1-9A-HJ-NP-Za-km-z]{32,44}$/,
  /^\/onchain\/networks\/solana\/pools\/[1-9A-HJ-NP-Za-km-z]{32,44}\/ohlcv\/minute$/,
  /^\/onchain\/networks\/solana\/pools\/[1-9A-HJ-NP-Za-km-z]{32,44}\/trades$/,
  /^\/onchain\/networks\/solana\/tokens\/[1-9A-HJ-NP-Za-km-z]{32,44}$/,
  /^\/onchain\/networks\/solana\/tokens\/[1-9A-HJ-NP-Za-km-z]{32,44}\/info$/,
  /^\/onchain\/search\/pools$/,
  /^\/simple\/price$/,
  /^\/onchain\/networks\/solana\/tokens\/multi\/[1-9A-HJ-NP-Za-km-z,]{32,1400}$/,
]

export function keyMode(): 'pro' | 'demo' | 'fixture' {
  if (process.env.COINGECKO_PRO_KEY) return 'pro'
  if (process.env.COINGECKO_DEMO_KEY) return 'demo'
  return 'fixture'
}

// Small in-memory cache per warm function instance. The CDN cache (Cache-Control s-maxage) does the rest.
const cache = new Map<string, { at: number; value: CgResult }>()
const STALE_MS = 5 * 60_000

export async function cg<T = any>(path: string, params: Record<string, string> = {}, ttlMs = 20_000): Promise<CgResult<T>> {
  if (!ALLOW.some((r) => r.test(path))) throw new HttpError(400, `path not allowed: ${path}`)
  const qs = new URLSearchParams(params).toString()
  const cacheKey = `${path}?${qs}`
  const hit = cache.get(cacheKey)
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as CgResult<T>

  const mode = keyMode()
  let value: CgResult<T>
  if (mode === 'fixture') {
    value = { body: fixtureFor(path) as T, source: 'fixture', fetchedAt: recordedAt() }
  } else {
    const root = mode === 'pro' ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3'
    const header = mode === 'pro' ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key'
    const key = (mode === 'pro' ? process.env.COINGECKO_PRO_KEY : process.env.COINGECKO_DEMO_KEY) as string
    const res = await fetch(`${root}${path}${qs ? `?${qs}` : ''}`, {
      headers: { accept: 'application/json', [header]: key },
      signal: AbortSignal.timeout(8_000),
    }).catch(() => null)
    if (!res || !res.ok) {
      // Rate limit or outage: keep a ride alive on the last good answer (at most 5 minutes old, still marked
      // with its real fetchedAt) instead of failing. A 404 is an answer, not an outage.
      if (hit && res?.status !== 404 && Date.now() - hit.at < STALE_MS) return hit.value as CgResult<T>
      const text = res ? await res.text().catch(() => '') : 'timeout'
      const status = !res ? 504 : res.status === 404 ? 404 : res.status === 429 ? 503 : 502
      throw new HttpError(status, `CoinGecko ${res?.status ?? 'timeout'}: ${text.slice(0, 200)}`)
    }
    value = { body: (await res.json()) as T, source: 'coingecko', fetchedAt: new Date().toISOString() }
  }
  cache.set(cacheKey, { at: Date.now(), value })
  if (cache.size > 500) cache.delete(cache.keys().next().value as string)
  return value
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

function recordedAt(): string {
  const f = join(FIXTURE_DIR, 'RECORDED_AT')
  return existsSync(f) ? readFileSync(f, 'utf8').trim() : 'unknown'
}

function readFixture(name: string): any {
  const f = join(FIXTURE_DIR, name)
  if (!existsSync(f)) throw new HttpError(404, `no recorded sample for this request (fixture mode: set COINGECKO_DEMO_KEY for live data)`)
  return JSON.parse(readFileSync(f, 'utf8'))
}

// Map a request path to a recorded response. Pools that only appear inside the trending list or a token's
// top_pools are served from those recordings, so every token on the picker can be opened in fixture mode.
function fixtureFor(path: string): any {
  const seg = path.split('/')
  if (path.endsWith('/trending_pools')) return readFixture('trending.json')
  if (path.startsWith('/onchain/networks/solana/tokens/')) {
    const addr = seg[5]
    if (path.endsWith('/info')) return readFixture(`info-${addr}.json`)
    if (existsSync(join(FIXTURE_DIR, `token-${addr}.json`))) return readFixture(`token-${addr}.json`)
    // Build the token view from a recorded pool whose base token is this address.
    const pool = allRecordedPools().find((p) => p.relationships?.base_token?.data?.id === `solana_${addr}`)
    if (!pool) throw new HttpError(404, 'no recorded sample for this token (fixture mode)')
    return {
      data: {
        id: `solana_${addr}`,
        type: 'token',
        attributes: {
          address: addr,
          name: pool.attributes.name.split(' / ')[0],
          symbol: pool.attributes.name.split(' / ')[0],
          price_usd: pool.attributes.base_token_price_usd,
          total_reserve_in_usd: pool.attributes.reserve_in_usd,
          volume_usd: { h24: pool.attributes.volume_usd?.h24 },
          fdv_usd: pool.attributes.fdv_usd,
          market_cap_usd: pool.attributes.market_cap_usd,
        },
        relationships: { top_pools: { data: [{ id: pool.id, type: 'pool' }] } },
      },
      included: [pool],
    }
  }
  if (path.startsWith('/onchain/networks/solana/pools/')) {
    const addr = seg[5]
    if (path.endsWith('/ohlcv/minute')) return readFixture(`ohlcv-${addr}.json`)
    if (path.endsWith('/trades')) return readFixture(`trades-${addr}.json`)
    const pool = allRecordedPools().find((p) => p.attributes?.address === addr)
    if (!pool) throw new HttpError(404, 'no recorded sample for this pool (fixture mode)')
    return { data: pool }
  }
  if (path === '/simple/price') return readFixture('simple-price.json')
  throw new HttpError(404, 'no recorded sample (fixture mode)')
}

function allRecordedPools(): any[] {
  const pools: any[] = []
  pools.push(...(readFixture('trending.json').data ?? []))
  for (const f of ['token-SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3.json']) {
    if (existsSync(join(FIXTURE_DIR, f))) pools.push(...(readFixture(f).included ?? []))
  }
  return pools
}
