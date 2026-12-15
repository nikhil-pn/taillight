import { HttpError } from './cg.js'

export function json(body: unknown, init: { status?: number; cacheSeconds?: number } = {}): Response {
  const headers: Record<string, string> = {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
  }
  headers['cache-control'] = init.cacheSeconds
    ? `public, s-maxage=${init.cacheSeconds}, stale-while-revalidate=${init.cacheSeconds}`
    : 'no-store'
  return new Response(JSON.stringify(body), { status: init.status ?? 200, headers })
}

export function fail(e: unknown): Response {
  if (e instanceof HttpError) return json({ error: e.message }, { status: e.status })
  console.error(e)
  return json({ error: 'internal error' }, { status: 500 })
}

/** The attribution every data response carries, so every screen that shows it can print it. */
export const ATTRIBUTION = {
  text: 'Data by CoinGecko API',
  url: 'https://www.coingecko.com/en/api/?utm_source=taillight&utm_medium=referral',
  onchain: 'On-chain data: GeckoTerminal',
  onchainUrl: 'https://www.geckoterminal.com/?utm_source=taillight&utm_medium=referral',
}

/**
 * A small per-IP limit, per warm function instance. It slows one client down; it is not a hard global cap
 * (serverless instances do not share memory). README "What you trust us for" says so.
 */
const hits = new Map<string, number[]>()
export function rateLimit(req: Request, bucket: string, max: number, windowMs = 60_000): void {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown'
  const key = `${bucket}:${ip}`
  const now = Date.now()
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs)
  if (list.length >= max) throw new HttpError(429, `too many ${bucket} requests, try again in a minute`)
  list.push(now)
  hits.set(key, list)
  if (hits.size > 5000) hits.delete(hits.keys().next().value as string)
}
