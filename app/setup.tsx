import { useQuery } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { Image } from 'expo-image'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Linking,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'
import { Attribution } from '@/components/attribution'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { useGenesis } from '@/components/wallet-card'
import { AppConfig } from '@/constants/app-config'
import { appStyles, colors } from '@/constants/app-styles'
import { TaillightLive } from '@/modules/taillight-live'
import { api, Security } from '@/utils/api'
import { pct, qty, tokensForUsd, usd } from '@/utils/format'
import { currentRide, newRideId, Ride, saveRide } from '@/utils/rides'
import { ReceiptStep, useReceipt } from '@/utils/use-receipt'

const BUDGETS = [10, 50, 250, 1000]

export default function Setup() {
  const { token, size: heldSize } = useLocalSearchParams<{ token: string; size?: string }>()
  const router = useRouter()
  const { account, connect } = useSeekerWallet()
  const genesis = useGenesis()
  const { sign } = useReceipt()
  const q = useQuery({ queryKey: ['token', token], queryFn: () => api.token(token!), enabled: !!token })
  const d = q.data

  const [budget, setBudget] = useState(50)
  const [sizeText, setSizeText] = useState(heldSize ?? '')
  const [target, setTarget] = useState(String(AppConfig.defaults.targetPct))
  const [stop, setStop] = useState(String(AppConfig.defaults.stopPct))
  const [liq, setLiq] = useState(String(AppConfig.defaults.liqDropPct))
  const [step, setStep] = useState<ReceiptStep>('idle')
  const [error, setError] = useState<string | null>(null)

  const price = d?.pool.priceUsd ?? 0
  useEffect(() => {
    // A ride opened from the wallet keeps the real held size until the rider picks a budget chip.
    if (price > 0 && !heldSize) setSizeText(String(tokensForUsd(budget, price)))
  }, [budget, price, heldSize])
  const size = Number(sizeText) || 0

  // Same x*y=k estimate the server uses, so the number here matches the lock screen.
  const preview = useMemo(() => {
    const mark = size * price
    const half = (d?.pool.liquidityUsd ?? 0) / 2
    const exit = mark > 0 && half > 0 ? ((half * mark) / (half + mark)) * 0.9975 : 0
    return { mark, exit, impact: mark > 0 ? (1 - exit / mark) * 100 : 0 }
  }, [size, price, d?.pool.liquidityUsd])

  async function start() {
    if (!d) return
    setError(null)
    try {
      if (await currentRide()) {
        setError('You already have a ride open. End it first.')
        return
      }
      if (!account) await connect()
      if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
        const res = await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS')
        if (res !== 'granted') {
          setError('Taillight needs notifications to put the ride on your lock screen. Allow them in Settings.')
          return
        }
      }
      const r = await sign(
        { kind: 'entry', token: d.token.address, pool: d.pool.pool, size, symbol: d.token.symbol },
        setStep,
      )
      if (!r.signed) {
        setError(r.error)
        return
      }
      const ride: Ride = {
        id: newRideId(),
        wallet: account?.address ?? '',
        token: d.token.address,
        pool: d.pool.pool,
        poolName: d.pool.poolName,
        symbol: d.token.symbol,
        name: d.token.name,
        imageUrl: d.token.imageUrl,
        size,
        entryPriceUsd: r.draft.priceUsd,
        entryLiquidityUsd: r.draft.liquidityUsd,
        entryExitUsd: r.draft.exitUsd,
        targetPct: Number(target) || 0,
        stopPct: Number(stop) || 0,
        liqDropPct: Number(liq) || 0,
        intervalSec: genesis.data?.genesis ? AppConfig.defaults.genesisIntervalSec : AppConfig.defaults.intervalSec,
        startedAt: Date.now(),
        entryReceipt: r.receipt,
        source: r.draft.source,
      }
      await saveRide(ride)
      TaillightLive.start({
        rideId: ride.id,
        apiBase: AppConfig.apiBase,
        token: ride.token,
        pool: ride.pool,
        symbol: ride.symbol,
        size: ride.size,
        entryPriceUsd: ride.entryPriceUsd,
        entryLiquidityUsd: ride.entryLiquidityUsd,
        targetPct: ride.targetPct,
        stopPct: ride.stopPct,
        liqDropPct: ride.liqDropPct,
        intervalSec: ride.intervalSec,
        maxMinutes: AppConfig.defaults.maxMinutes,
        startedAt: ride.startedAt,
      })
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
      router.replace({ pathname: '/ride', params: r.error ? { warn: r.error } : {} })
    } catch (e: any) {
      setStep('error')
      setError(String(e?.message ?? e))
    }
  }

  if (q.isLoading) return <ActivityIndicator style={{ flex: 1, backgroundColor: colors.bg }} color={colors.accent} />
  if (q.error || !d)
    return (
      <View style={[appStyles.screen, { padding: 16, gap: 12 }]}>
        <Text style={appStyles.textDanger}>{q.error ? (q.error as Error).message : 'Token not found'}</Text>
        <Pressable style={appStyles.buttonGhost} onPress={() => q.refetch()}>
          <Text style={appStyles.buttonGhostText}>Try again</Text>
        </Pressable>
      </View>
    )

  const busy = step === 'building' || step === 'signing' || step === 'landing'
  return (
    <ScrollView style={appStyles.screen} contentContainerStyle={appStyles.scroll} keyboardShouldPersistTaps="handled">
      <View style={[appStyles.card, { flexDirection: 'row', gap: 12, alignItems: 'center' }]}>
        {d.token.imageUrl ? (
          <Image source={{ uri: d.token.imageUrl }} style={{ width: 48, height: 48, borderRadius: 24 }} />
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={appStyles.h2}>
            {d.token.symbol} <Text style={appStyles.muted}>{d.token.name}</Text>
          </Text>
          <Text style={appStyles.big}>{usd(price)}</Text>
          <Text style={appStyles.muted}>
            {pct(d.pool.change.h1, 1)} 1h · {pct(d.pool.change.h24, 1)} 24h
          </Text>
        </View>
      </View>

      <View style={appStyles.card}>
        <Text style={appStyles.label}>Pool the ride watches</Text>
        <Text style={appStyles.text}>
          {d.pool.poolName} on {d.pool.dex} · liquidity {usd(d.pool.liquidityUsd)}
        </Text>
        <Text style={appStyles.muted}>
          Deepest of {d.poolCount} pools CoinGecko lists for this token. Last hour: {d.pool.buys1h} buys ·{' '}
          {d.pool.sells1h} sells.
        </Text>
      </View>

      {d.security ? <SecurityCard s={d.security} /> : null}

      <View style={appStyles.card}>
        <Text style={appStyles.label}>Your position</Text>
        <View style={[appStyles.row, { flexWrap: 'wrap' }]}>
          {BUDGETS.map((b) => (
            <Pressable
              key={b}
              style={[appStyles.chip, budget === b && appStyles.chipOn]}
              onPress={() => {
                setBudget(b)
                if (price > 0) setSizeText(String(tokensForUsd(b, price)))
              }}
            >
              <Text style={appStyles.chipText}>${b}</Text>
            </Pressable>
          ))}
        </View>
        <View style={appStyles.row}>
          <TextInput
            style={[appStyles.input, { flex: 1 }]}
            keyboardType="decimal-pad"
            value={sizeText}
            onChangeText={setSizeText}
            testID="size-input"
          />
          <Text style={appStyles.text}>{d.token.symbol}</Text>
        </View>
        <Text style={appStyles.muted}>
          Worth {usd(preview.mark)} at the CoinGecko price. Selling it all now ≈ {usd(preview.exit)} (
          {preview.impact.toFixed(2)}% impact, our estimate from the pool reserve).
        </Text>
      </View>

      <View style={appStyles.card}>
        <Text style={appStyles.label}>Alarms</Text>
        <Field label="Target, % up" value={target} onChange={setTarget} color={colors.up} />
        <Field label="Stop, % down" value={stop} onChange={setStop} color={colors.down} />
        <Field label="Liquidity pulled, % of the pool" value={liq} onChange={setLiq} color={colors.warn} />
        <Text style={appStyles.muted}>
          Checked every {genesis.data?.genesis ? AppConfig.defaults.genesisIntervalSec : AppConfig.defaults.intervalSec}{' '}
          s on the lock screen. An alarm rings until you answer it; Snooze rings it again in 5 min if the line is still
          crossed. It also rings when one wallet sells 2% of the pool or more in a single trade (CoinGecko trades).
        </Text>
      </View>

      {error ? <Text style={[appStyles.textDanger, { fontSize: 14 }]}>{error}</Text> : null}
      <Pressable
        style={[appStyles.button, { opacity: busy || size <= 0 ? 0.6 : 1 }]}
        disabled={busy || size <= 0}
        onPress={start}
        testID="start-ride-sign"
      >
        <Text style={appStyles.buttonText}>
          {step === 'building'
            ? 'Preparing receipt…'
            : step === 'signing'
              ? 'Approve in your wallet…'
              : step === 'landing'
                ? 'Writing receipt to devnet…'
                : account
                  ? 'Start ride · sign receipt'
                  : 'Connect wallet and start'}
        </Text>
      </Pressable>
      <Text style={[appStyles.muted, { textAlign: 'center' }]}>
        The receipt is a devnet memo with this price. Taillight pays the fee, so an empty wallet works. No tokens move.
      </Text>
      <Pressable onPress={() => Linking.openURL(`https://www.geckoterminal.com/solana/pools/${d.pool.pool}`)}>
        <Text style={[appStyles.muted, { textAlign: 'center', textDecorationLine: 'underline' }]}>
          View this pool on GeckoTerminal
        </Text>
      </Pressable>
      <Attribution source={d.source} />
    </ScrollView>
  )
}

function Field({
  label,
  value,
  onChange,
  color,
}: {
  label: string
  value: string
  onChange: (s: string) => void
  color: string
}) {
  return (
    <View style={appStyles.between}>
      <Text style={[appStyles.text, { flex: 1 }]}>{label}</Text>
      <TextInput
        style={[appStyles.input, { width: 90, textAlign: 'right', color }]}
        keyboardType="decimal-pad"
        value={value}
        onChangeText={onChange}
      />
    </View>
  )
}

function SecurityCard({ s }: { s: Security }) {
  const flag = (v: string) => (v === 'yes' ? colors.warn : v === 'no' ? colors.up : colors.muted)
  return (
    <View style={appStyles.card}>
      <Text style={appStyles.label}>Before you ride · CoinGecko token info</Text>
      <View style={appStyles.between}>
        <Text style={appStyles.text}>GT Score</Text>
        <Text style={appStyles.num}>{s.gtScore === null ? '–' : `${s.gtScore.toFixed(0)}/100`}</Text>
      </View>
      <View style={appStyles.between}>
        <Text style={appStyles.text}>Mint authority</Text>
        <Text style={[appStyles.num, { color: flag(s.mintAuthority) }]}>{s.mintAuthority}</Text>
      </View>
      <View style={appStyles.between}>
        <Text style={appStyles.text}>Freeze authority</Text>
        <Text style={[appStyles.num, { color: flag(s.freezeAuthority) }]}>{s.freezeAuthority}</Text>
      </View>
      <View style={appStyles.between}>
        <Text style={appStyles.text}>Top 10 holders</Text>
        <Text style={appStyles.num}>{s.top10Pct === null ? '–' : `${s.top10Pct.toFixed(1)}%`}</Text>
      </View>
      <View style={appStyles.between}>
        <Text style={appStyles.text}>Holders</Text>
        <Text style={appStyles.num}>{s.holders === null ? '–' : qty(s.holders)}</Text>
      </View>
      <Text style={{ color: colors.faint, fontSize: 12 }}>
        Honeypot check: {s.honeypot}. {s.verified ? 'Verified on GeckoTerminal.' : 'Metadata not verified.'}
      </Text>
    </View>
  )
}
