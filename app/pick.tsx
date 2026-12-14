import { useQuery } from '@tanstack/react-query'
import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native'
import { Attribution } from '@/components/attribution'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { AppConfig } from '@/constants/app-config'
import { appStyles, colors } from '@/constants/app-styles'
import { api, Holding, TrendingPool } from '@/utils/api'
import { pct, qty, usd } from '@/utils/format'
import { fetchReplayInfo, startReplay } from '@/utils/replay'

const isMint = (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s.trim())

export default function Pick() {
  const router = useRouter()
  const [paste, setPaste] = useState('')
  const [replayError, setReplayError] = useState<string | null>(null)
  const trending = useQuery({ queryKey: ['trending'], queryFn: api.trending, staleTime: 60_000 })

  const { account } = useSeekerWallet()
  const holdings = useQuery({
    queryKey: ['holdings', account?.address],
    queryFn: () => api.holdings(account!.address),
    enabled: !!account,
    staleTime: 30_000,
  })

  const open = (token: string, size?: number) =>
    router.push({ pathname: '/setup', params: size ? { token, size: String(size) } : { token } })

  return (
    <FlatList
      style={appStyles.screen}
      contentContainerStyle={appStyles.scroll}
      data={trending.data?.pools ?? []}
      keyExtractor={(p) => p.pool}
      ListHeaderComponent={
        <View style={{ gap: 14 }}>
          {account ? (
            <View style={appStyles.card} testID="holdings">
              <Text style={appStyles.label}>Ride a token you hold (Solana mainnet)</Text>
              {holdings.isLoading ? <ActivityIndicator color={colors.accent} /> : null}
              {holdings.error ? <Text style={appStyles.textDanger}>{(holdings.error as Error).message}</Text> : null}
              {holdings.data && holdings.data.holdings.length === 0 ? (
                <Text style={appStyles.muted}>This wallet holds no SPL tokens on mainnet. Pick one below instead.</Text>
              ) : null}
              {(holdings.data?.holdings ?? []).slice(0, 6).map((h) => (
                <HoldingRow key={h.mint} h={h} onPress={() => open(h.mint, h.amount)} />
              ))}
            </View>
          ) : null}

          <Pressable
            style={[appStyles.card, { borderColor: colors.warn }]}
            onPress={async () => {
              try {
                await startReplay(await fetchReplayInfo())
                router.replace('/ride')
              } catch (e: any) {
                setReplayError(String(e?.message ?? e))
              }
            }}
            testID="pick-replay"
          >
            <Text style={appStyles.label}>Replay · no wallet needed</Text>
            <Text style={appStyles.h2}>Ride a real crash</Text>
            <Text style={appStyles.muted}>
              ORDILINK fell 49% in 35 minutes on 14 Dec. Lock your phone and watch the stop alarm fire, played back from
              CoinGecko minute candles.
            </Text>
            {replayError ? <Text style={appStyles.textDanger}>{replayError}</Text> : null}
          </Pressable>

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

function HoldingRow({ h, onPress }: { h: Holding; onPress: () => void }) {
  return (
    <Pressable style={[appStyles.between, { paddingVertical: 6 }]} onPress={onPress} testID={`holding-${h.mint}`}>
      <View style={[appStyles.row, { flex: 1 }]}>
        {h.imageUrl ? (
          <Image source={{ uri: h.imageUrl }} style={{ width: 28, height: 28, borderRadius: 14 }} />
        ) : (
          <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.cardHigh }} />
        )}
        <View style={{ flex: 1 }}>
          <Text style={appStyles.text} numberOfLines={1}>
            {h.symbol ?? `${h.mint.slice(0, 4)}…${h.mint.slice(-4)}`}
          </Text>
          <Text style={appStyles.muted} numberOfLines={1}>
            {qty(h.amount)} held
          </Text>
        </View>
      </View>
      <Text style={appStyles.num}>{h.valueUsd !== null ? usd(h.valueUsd) : 'no price'}</Text>
    </Pressable>
  )
}
