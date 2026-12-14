// GET /api/trending -> CoinGecko trending Solana pools, trimmed for the picker.
import { cg } from '../lib/cg.js'
import { ATTRIBUTION, fail, json } from '../lib/http.js'
import { poolSnapshot } from '../lib/ride.js'

export async function GET(): Promise<Response> {
  try {
    const r = await cg('/onchain/networks/solana/trending_pools', { include: 'base_token' }, 60_000)
    const tokens = new Map<string, any>((r.body.included ?? []).map((t: any) => [t.id, t.attributes]))
    const pools = (r.body.data ?? []).map((p: any) => {
      const baseId: string = p.relationships?.base_token?.data?.id ?? ''
      const token = baseId.replace(/^solana_/, '')
      const t = tokens.get(baseId) ?? {}
      const s = poolSnapshot(p, token)
      return {
        token,
        pool: s.pool,
        symbol: t.symbol ?? s.poolName.split(' / ')[0],
        name: t.name ?? s.poolName,
        imageUrl: t.image_url && t.image_url !== 'missing.png' ? t.image_url : null,
        poolName: s.poolName,
        dex: s.dex,
        priceUsd: s.priceUsd,
        liquidityUsd: s.liquidityUsd,
        volume24hUsd: s.volume24hUsd,
        change: s.change,
        buys5m: s.buys5m,
        sells5m: s.sells5m,
        poolCreatedAt: p.attributes?.pool_created_at ?? null,
      }
    })
    return json({ pools, source: r.source, fetchedAt: r.fetchedAt, attribution: ATTRIBUTION }, { cacheSeconds: 60 })
  } catch (e) {
    return fail(e)
  }
}
