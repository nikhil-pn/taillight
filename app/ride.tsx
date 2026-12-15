import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Linking, Pressable, ScrollView, Text, View } from 'react-native'
import { Attribution } from '@/components/attribution'
import { Sparkline } from '@/components/sparkline'
import { AppConfig } from '@/constants/app-config'
import { appStyles, colors } from '@/constants/app-styles'
import { TaillightLive } from '@/modules/taillight-live'
import { api } from '@/utils/api'
import { ago, duration, pct, qty, usd } from '@/utils/format'
import { replayConfig } from '@/utils/replay'
import { saveRide } from '@/utils/rides'
import { useLiveRide } from '@/utils/use-live-ride'

const ALARM_NAME: Record<string, string> = { target: 'Target hit', stop: 'Stop hit', liquidity: 'Liquidity pulled' }

export default function RideScreen() {
  const router = useRouter()
  const { warn } = useLocalSearchParams<{ warn?: string }>()
  const { ride, live, running, loaded, refresh } = useLiveRide()
  const chart = useQuery({
    queryKey: ['chart', ride?.pool, ride?.token],
    queryFn: () => api.chart(ride!.pool, ride!.token),
    enabled: !!ride && !ride.replay,
    refetchInterval: 60_000,
  })

  if (!loaded) return <View style={appStyles.screen} />
  if (!ride)
    return (
      <View style={[appStyles.screen, { padding: 16, gap: 12 }]}>
        <Text style={appStyles.text}>No ride is open.</Text>
        <Pressable style={appStyles.button} onPress={() => router.replace('/pick')}>
          <Text style={appStyles.buttonText}>Start a ride</Text>
        </Pressable>
      </View>
    )

  const last = live?.last
  const pnl = last?.pnlPct ?? 0
  const up = pnl >= 0

  function resume() {
    if (ride!.replay) {
      TaillightLive.start(replayConfig(ride!))
      setTimeout(refresh, 500)
      return
    }
    TaillightLive.start({
      rideId: ride!.id,
      apiBase: AppConfig.apiBase,
      token: ride!.token,
      pool: ride!.pool,
      symbol: ride!.symbol,
      size: ride!.size,
      entryPriceUsd: ride!.entryPriceUsd,
      entryLiquidityUsd: ride!.entryLiquidityUsd,
      targetPct: ride!.targetPct,
      stopPct: ride!.stopPct,
      liqDropPct: ride!.liqDropPct,
      intervalSec: ride!.intervalSec,
      maxMinutes: AppConfig.defaults.maxMinutes,
      startedAt: ride!.startedAt,
    })
    setTimeout(refresh, 500)
  }

  async function abandon() {
    TaillightLive.stop()
    await saveRide({
      ...ride!,
      endedAt: Date.now(),
      exitPriceUsd: last?.priceUsd,
      exitUsd: last?.exitUsd,
      pnlPct: last?.pnlPct,
      exitReceipt: null,
    })
    router.replace('/')
  }

  return (
    <ScrollView style={appStyles.screen} contentContainerStyle={appStyles.scroll}>
      {warn ? (
        <View style={[appStyles.card, { borderColor: colors.warn }]}>
          <Text style={{ color: colors.warn, fontWeight: '700' }}>
            Ride started, but the start receipt did not land
          </Text>
          <Text style={appStyles.muted}>{warn}</Text>
        </View>
      ) : null}

      {ride.replay ? (
        <View style={[appStyles.card, { borderColor: colors.warn }]}>
          <Text style={{ color: colors.warn, fontWeight: '700' }}>Replay of a real crash</Text>
          <Text style={appStyles.muted}>
            Recorded CoinGecko minute candles from 14 Dec 2026, one minute every {ride.intervalSec} s. Lock the phone
            now: the stop alarm at −{ride.stopPct}% fires from the same engine as a live ride. No wallet, no receipts.
          </Text>
        </View>
      ) : null}

      <View style={[appStyles.card, { borderColor: running ? colors.accent : colors.border }]}>
        <View style={appStyles.between}>
          <Text style={appStyles.label}>
            {running ? `Live · on your lock screen · every ${ride.intervalSec} s` : 'Not running'}
          </Text>
          <Text style={appStyles.muted}>{duration(Date.now() - ride.startedAt)}</Text>
        </View>
        <Text style={appStyles.h2}>
          {qty(ride.size)} {ride.symbol}
        </Text>
        <Text style={appStyles.big} testID="ride-price">
          {usd(last?.priceUsd ?? ride.entryPriceUsd)}
        </Text>
        <Text style={[appStyles.num, { fontSize: 20 }, up ? appStyles.textSuccess : appStyles.textDanger]}>
          {up ? '▲' : '▼'} {pct(pnl)} since {usd(ride.entryPriceUsd)}
        </Text>
        {ride.replay ? null : (
          <>
            <Sparkline candles={chart.data?.candles ?? []} entry={ride.entryPriceUsd} />
            <Text style={{ color: colors.faint, fontSize: 11 }}>Last 60 one-minute closes · line = your entry</Text>
          </>
        )}
      </View>

      <View style={appStyles.card}>
        <Text style={appStyles.label}>If you sold now</Text>
        {last?.jupiterOutUsd ? (
          <>
            <Text style={appStyles.big}>{usd(last.jupiterOutUsd)}</Text>
            <Text style={appStyles.muted}>
              Jupiter's quote for the whole position into USDC{last.jupiterRoute ? ` via ${last.jupiterRoute}` : ''}. Our
              CoinGecko pool estimate: {usd(last.exitUsd)} ({last.impactPct.toFixed(2)}% impact and fee).
            </Text>
          </>
        ) : (
          <>
            <Text style={appStyles.big}>{usd(last?.exitUsd ?? ride.entryExitUsd)}</Text>
            <Text style={appStyles.muted}>
              Marked at {usd(last?.markUsd)}; {last ? `${last.impactPct.toFixed(2)}% lost to price impact and fee` : ''}.
              Our estimate from the pool reserve (x·y=k), not a quote.
            </Text>
          </>
        )}
      </View>

      <View style={appStyles.card}>
        <Text style={appStyles.label}>Pool · {ride.poolName}</Text>
        <View style={appStyles.between}>
          <Text style={appStyles.text}>Liquidity</Text>
          <Text style={appStyles.num}>
            {usd(last?.liquidityUsd ?? ride.entryLiquidityUsd)}{' '}
            <Text style={{ color: (last?.liqDropPct ?? 0) > 0 ? colors.down : colors.up }}>
              ({last ? pct(-last.liqDropPct, 1) : '–'})
            </Text>
          </Text>
        </View>
        <View style={appStyles.between}>
          <Text style={appStyles.text}>Last 5 min</Text>
          <Text style={appStyles.num}>
            {last?.buys5m ?? '–'} buys · {last?.sells5m ?? '–'} sells
          </Text>
        </View>
        {last?.bigSell5m ? (
          <View style={appStyles.between}>
            <Text style={appStyles.text}>Biggest sell, 5 min</Text>
            <Text style={[appStyles.num, last.bigSell5m.pctOfPool >= 2 ? appStyles.textDanger : null]}>
              {usd(last.bigSell5m.usd)} · {last.bigSell5m.pctOfPool.toFixed(1)}% of pool
            </Text>
          </View>
        ) : null}
        <View style={appStyles.between}>
          <Text style={appStyles.text}>Alarms</Text>
          <Text style={appStyles.num}>
            <Text style={{ color: colors.up }}>+{ride.targetPct}%</Text> ·{' '}
            <Text style={{ color: colors.down }}>−{ride.stopPct}%</Text> ·{' '}
            <Text style={{ color: colors.warn }}>liq −{ride.liqDropPct}%</Text>
          </Text>
        </View>
        {(live?.fired ?? []).map((a) => (
          <Text key={a.kind} style={{ color: a.kind === 'target' ? colors.up : colors.down, fontWeight: '700' }}>
            {ALARM_NAME[a.kind]} {ago(a.at)} at {usd(a.priceUsd)} ({pct(a.pnlPct)})
          </Text>
        ))}
        {live?.lastError ? <Text style={{ color: colors.warn }}>Last update failed: {live.lastError}</Text> : null}
        {last ? (
          <Text style={{ color: colors.faint, fontSize: 12 }}>
            Updated {ago(last.at)} · {live?.ticks ?? 0} updates
          </Text>
        ) : null}
      </View>

      {ride.entryReceipt ? (
        <Pressable onPress={() => Linking.openURL(ride.entryReceipt!.explorer)}>
          <Text style={[appStyles.muted, { textAlign: 'center', textDecorationLine: 'underline' }]}>
            Start receipt on devnet
          </Text>
        </Pressable>
      ) : null}

      <Pressable style={appStyles.button} onPress={() => router.push('/exit')} testID="exit-ride">
        <Text style={appStyles.buttonText}>Exit</Text>
      </Pressable>
      <View style={appStyles.row}>
        {running ? (
          <Pressable style={[appStyles.buttonGhost, { flex: 1 }]} onPress={() => TaillightLive.refresh()}>
            <Text style={appStyles.buttonGhostText}>Refresh now</Text>
          </Pressable>
        ) : (
          <Pressable style={[appStyles.buttonGhost, { flex: 1 }]} onPress={resume}>
            <Text style={appStyles.buttonGhostText}>Resume on lock screen</Text>
          </Pressable>
        )}
        <Pressable style={[appStyles.buttonGhost, { flex: 1 }]} onPress={abandon}>
          <Text style={appStyles.buttonGhostText}>End without receipt</Text>
        </Pressable>
      </View>
      {running ? (
        <Pressable onPress={() => TaillightLive.testAlarm()} testID="test-alarm">
          <Text style={[appStyles.muted, { textAlign: 'center', textDecorationLine: 'underline' }]}>
            Test the alarm (marked as a test, not a signal)
          </Text>
        </Pressable>
      ) : null}
      <Attribution source={last?.source ?? ride.source} />
    </ScrollView>
  )
}
