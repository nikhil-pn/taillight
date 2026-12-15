import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Attribution } from '@/components/attribution'
import { WalletCard } from '@/components/wallet-card'
import { appStyles, colors } from '@/constants/app-styles'
import { ago, pct, usd } from '@/utils/format'
import { loadRides, Ride } from '@/utils/rides'
import { useLiveRide } from '@/utils/use-live-ride'

export default function Home() {
  const router = useRouter()
  const { ride, live, running } = useLiveRide()
  const [past, setPast] = useState<Ride[]>([])

  useFocusEffect(
    useCallback(() => {
      loadRides().then((r) => setPast(r.filter((x) => x.endedAt).slice(0, 3)))
    }, []),
  )

  const last = live?.last
  return (
    <SafeAreaView style={appStyles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={appStyles.scroll}>
        <View style={{ gap: 4, marginTop: 8 }}>
          <View style={appStyles.row}>
            <View style={{ width: 22, height: 8, borderRadius: 4, backgroundColor: colors.accent }} />
            <Text style={appStyles.h1}>Taillight</Text>
          </View>
          <Text style={appStyles.muted}>
            Your open trade, pinned to the lock screen. Live price, pool liquidity and what you would get if you sold
            now.
          </Text>
        </View>

        <WalletCard />

        {ride ? (
          <Pressable
            style={[appStyles.card, { borderColor: colors.accent }]}
            onPress={() => router.push('/ride')}
            testID="live-ride-card"
          >
            <View style={appStyles.between}>
              <Text style={appStyles.label}>{running ? 'Riding now · on your lock screen' : 'Ride paused'}</Text>
              <Text style={{ color: colors.accent, fontWeight: '800' }}>Open</Text>
            </View>
            <Text style={appStyles.h2}>
              {ride.symbol} {last ? usd(last.priceUsd) : usd(ride.entryPriceUsd)}
            </Text>
            {last ? (
              <Text style={[appStyles.num, last.pnlPct >= 0 ? appStyles.textSuccess : appStyles.textDanger]}>
                {pct(last.pnlPct)} · exit now ≈ {usd(last.exitUsd)}
              </Text>
            ) : (
              <Text style={appStyles.muted}>Waiting for the first update…</Text>
            )}
          </Pressable>
        ) : (
          <Pressable style={appStyles.button} onPress={() => router.push('/pick')} testID="start-ride">
            <Text style={appStyles.buttonText}>Start a ride</Text>
          </Pressable>
        )}

        <View style={appStyles.card}>
          <Text style={appStyles.label}>How a ride works</Text>
          <Text style={appStyles.text}>1. Pick a Solana token (trending on CoinGecko, SKR, or paste a mint).</Text>
          <Text style={appStyles.text}>2. Set a target, a stop and a liquidity alarm. Sign the start receipt.</Text>
          <Text style={appStyles.text}>
            3. Lock your phone. The ride stays on the lock screen and refreshes every 30 s.
          </Text>
          <Text style={appStyles.text}>4. When a line is crossed it rings until you answer. Sell all or half, then sign the end receipt.</Text>
        </View>

        {past.length ? (
          <View style={appStyles.card}>
            <View style={appStyles.between}>
              <Text style={appStyles.label}>Recent rides</Text>
              <Pressable onPress={() => router.push('/history')} hitSlop={12}>
                <Text style={{ color: colors.accent, fontWeight: '700' }}>All</Text>
              </Pressable>
            </View>
            {past.map((r) => (
              <View key={r.id} style={appStyles.between}>
                <Text style={appStyles.text}>
                  {r.symbol} · {ago(r.endedAt!)}
                </Text>
                <Text style={[appStyles.num, (r.pnlPct ?? 0) >= 0 ? appStyles.textSuccess : appStyles.textDanger]}>
                  {pct(r.pnlPct)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <Attribution source={last?.source} />
      </ScrollView>
    </SafeAreaView>
  )
}
