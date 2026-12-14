// GET /api/token?address=<mint> -> token, its deepest pool and the security lines shown at ride start.
import { cg, HttpError } from '../lib/cg.js'
import { ATTRIBUTION, fail, json } from '../lib/http.js'
import { deepestPool, isAddress, poolSnapshot, securityLines } from '../lib/ride.js'

export async function GET(req: Request): Promise<Response> {
  try {
    const address = new URL(req.url).searchParams.get('address')
    if (!isAddress(address)) throw new HttpError(400, 'address must be a Solana mint address')
    const [tok, info] = await Promise.all([
      cg(`/onchain/networks/solana/tokens/${address}`, { include: 'top_pools' }, 30_000),
      cg(`/onchain/networks/solana/tokens/${address}/info`, {}, 300_000).catch(() => null),
    ])
    const a = tok.body.data?.attributes ?? {}
    const pool = deepestPool(tok.body)
    if (!pool) throw new HttpError(404, 'CoinGecko lists no Solana pool for this token')
    const ia = info?.body?.data?.attributes ?? {}
    return json(
      {
        token: {
          address,
          name: a.name ?? ia.name ?? '',
          symbol: a.symbol ?? ia.symbol ?? '',
          decimals: a.decimals ?? ia.decimals ?? null,
          imageUrl: ia.image_url ?? (a.image_url && a.image_url !== 'missing.png' ? a.image_url : null),
          priceUsd: Number(a.price_usd ?? 0),
          totalLiquidityUsd: Number(a.total_reserve_in_usd ?? 0),
          coingeckoId: a.coingecko_coin_id ?? ia.coingecko_coin_id ?? null,
        },
        pool: poolSnapshot(pool, address),
        poolCount: (tok.body.included ?? []).length,
        security: info ? securityLines(info.body) : null,
        source: tok.source,
        fetchedAt: tok.fetchedAt,
        attribution: ATTRIBUTION,
      },
      { cacheSeconds: 20 },
    )
  } catch (e) {
    return fail(e)
  }
}
