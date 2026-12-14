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
