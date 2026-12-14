import { useQuery } from '@tanstack/react-query'
import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native'
import { Attribution } from '@/components/attribution'
import { AppConfig } from '@/constants/app-config'
import { appStyles, colors } from '@/constants/app-styles'
import { api, TrendingPool } from '@/utils/api'
import { pct, usd } from '@/utils/format'

const isMint = (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s.trim())

export default function Pick() {
  const router = useRouter()
  const [paste, setPaste] = useState('')
  const trending = useQuery({ queryKey: ['trending'], queryFn: api.trending, staleTime: 60_000 })

  const open = (token: string) => router.push({ pathname: '/setup', params: { token } })

  return (
    <FlatList
      style={appStyles.screen}
      contentContainerStyle={appStyles.scroll}
      data={trending.data?.pools ?? []}
      keyExtractor={(p) => p.pool}
      ListHeaderComponent={
        <View style={{ gap: 14 }}>
          <Pressable
            style={[appStyles.card, { borderColor: colors.accent }]}
            onPress={() => open(AppConfig.skr.mint)}
            testID="pick-skr"
          >
            <Text style={appStyles.label}>One tap</Text>
            <Text style={appStyles.h2}>Ride SKR</Text>
            <Text style={appStyles.muted}>
              Seeker&apos;s own token, priced from its deepest Solana pool on CoinGecko.
            </Text>
          </Pressable>

          <View style={appStyles.card}>
            <Text style={appStyles.label}>Paste a token mint</Text>
            <View style={appStyles.row}>
              <TextInput
                style={[appStyles.input, { flex: 1 }]}
                placeholder="Solana mint address"
                placeholderTextColor={colors.faint}
                autoCapitalize="none"
                autoCorrect={false}
                value={paste}
                onChangeText={setPaste}
                testID="paste-mint"
              />
              <Pressable
                style={[appStyles.buttonGhost, { opacity: isMint(paste) ? 1 : 0.4 }]}
                disabled={!isMint(paste)}
                onPress={() => open(paste.trim())}
              >
                <Text style={appStyles.buttonGhostText}>Open</Text>
              </Pressable>
            </View>
          </View>

          <Text style={[appStyles.label, { marginTop: 4 }]}>Trending Solana pools on CoinGecko</Text>
          {trending.isLoading ? <ActivityIndicator color={colors.accent} /> : null}
          {trending.error ? (
            <Text style={appStyles.textDanger}>{String((trending.error as Error).message)}</Text>
          ) : null}
        </View>
      }
      renderItem={({ item }) => <PoolRow p={item} onPress={() => open(item.token)} />}
      ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
      ListFooterComponent={<Attribution source={trending.data?.source} />}
    />
  )
}

function PoolRow({ p, onPress }: { p: TrendingPool; onPress: () => void }) {
  const h1 = p.change.h1
  return (
    <Pressable style={[appStyles.card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]} onPress={onPress}>
      {p.imageUrl ? (
        <Image source={{ uri: p.imageUrl }} style={{ width: 36, height: 36, borderRadius: 18 }} />
      ) : (
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.cardHigh }} />
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={appStyles.h2} numberOfLines={1}>
          {p.symbol}
        </Text>
        <Text style={appStyles.muted} numberOfLines={1}>
          {p.poolName} · {p.dex} · liq {usd(p.liquidityUsd)}
        </Text>
        <Text style={{ color: colors.faint, fontSize: 12 }}>
          last 5 min: {p.buys5m} buys · {p.sells5m} sells
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Text style={appStyles.num}>{usd(p.priceUsd)}</Text>
        <Text
          style={[{ fontSize: 13, fontWeight: '700' }, (h1 ?? 0) >= 0 ? appStyles.textSuccess : appStyles.textDanger]}
        >
          {pct(h1, 1)} 1h
        </Text>
      </View>
    </Pressable>
  )
}
