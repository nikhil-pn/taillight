import { useQuery } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, View } from 'react-native'
import { Base64 } from 'js-base64'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Attribution } from '@/components/attribution'
import { appStyles, colors } from '@/constants/app-styles'
import { TaillightLive } from '@/modules/taillight-live'
import { api, SwapResult } from '@/utils/api'
import { executeSell, sellOrder } from '@/utils/jupiter'
import { duration, pct, qty, usd } from '@/utils/format'
import { Ride, saveRide } from '@/utils/rides'
import { useLiveRide } from '@/utils/use-live-ride'
import { ReceiptStep, useReceipt } from '@/utils/use-receipt'

export default function Exit() {
  const router = useRouter()
  // "Sell half" on the lock screen opens this screen with fraction=0.5; "Sell all" (or the app) with 1.
  const params = useLocalSearchParams<{ fraction?: string }>()
  const [fraction, setFraction] = useState(params.fraction === '0.5' ? 0.5 : 1)
  const [partNote, setPartNote] = useState<string | null>(null)
  const { ride, live, loaded } = useLiveRide(5000)
  const { sign, account } = useReceipt()
  const [step, setStep] = useState<ReceiptStep>('idle')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<Ride | null>(null)
  const [swap, setSwap] = useState<(SwapResult & { outUsd: number }) | null>(null)
  const snap = useQuery({
    queryKey: ['snapshot', ride?.token, ride?.pool, ride?.size],
    queryFn: () => api.snapshot(ride!.token, ride!.pool, ride!.size),
    enabled: !!ride && !done && !ride.replay,
    refetchInterval: 15_000,
  })

  if (done) return <Done ride={done} note={error} onClose={() => router.dismissTo('/')} />
  if (!loaded) return <View style={appStyles.screen} />
  if (!ride)
    return (
      <View style={[appStyles.screen, { padding: 16 }]}>
        <Text style={appStyles.text}>No ride is open.</Text>
      </View>
    )

  // A replay has no live pool to ask: use what the service last played back.
  const s = ride.replay ? (live?.last as typeof snap.data) : snap.data
  const pnl = s ? (s.priceUsd / ride.entryPriceUsd - 1) * 100 : null
  const busy = step === 'building' || step === 'signing' || step === 'landing'

  async function endReplay() {
    TaillightLive.stop()
    const last = live?.last
    const ended: Ride = {
      ...ride!,
      endedAt: Date.now(),
      exitPriceUsd: last?.priceUsd,
      exitUsd: last?.exitUsd,
      pnlPct: last?.pnlPct,
      exitReceipt: null,
      alarms: (live?.fired ?? []).map((a) => ({ kind: a.kind, at: a.at, pnlPct: a.pnlPct })),
    }
    await saveRide(ended)
    setDone(ended)
  }

  async function exit() {
    if (ride!.replay) return endReplay()
    setError(null)
    try {
      const r = await sign(
        {
          kind: 'exit',
          token: ride!.token,
          pool: ride!.pool,
          size: ride!.size,
          symbol: ride!.symbol,
          entrySignature: ride!.entryReceipt?.signature,
        },
        setStep,
      )
      if (!r.signed) {
        setError(r.error)
        return
      }
      TaillightLive.stop()
      const ended: Ride = {
        ...ride!,
        endedAt: Date.now(),
        exitPriceUsd: r.draft.priceUsd,
        exitUsd: r.draft.exitUsd,
        // The receipt carries P/L only when it can prove the entry (a start receipt on devnet). The screen always shows
        // the rider's own result.
        pnlPct: r.draft.pnlPct ?? (ride!.entryPriceUsd > 0 ? (r.draft.priceUsd / ride!.entryPriceUsd - 1) * 100 : undefined),
        exitReceipt: r.receipt,
        swap: swap ? { signature: swap.signature, explorer: swap.explorer, outUsd: swap.outUsd } : undefined,
        alarms: (live?.fired ?? []).map((a) => ({ kind: a.kind, at: a.at, pnlPct: a.pnlPct })),
      }
      await saveRide(ended)
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
      if (r.error) setError(`Ride closed, but the end receipt did not land: ${r.error}`)
      setDone(ended)
    } catch (e: any) {
      setStep('error')
      setError(String(e?.message ?? e))
    }
  }

  return (
    <ScrollView style={appStyles.screen} contentContainerStyle={appStyles.scroll}>
      <View style={appStyles.card}>
        <Text style={appStyles.label}>
          Exit {qty(ride.size)} {ride.symbol}
        </Text>
        {s ? (
          <>
            <Text style={appStyles.big}>{usd(s.exitUsd)}</Text>
            <Text style={appStyles.muted}>
              Estimated proceeds if sold into {s.poolName} now ({s.impactPct.toFixed(2)}% impact + fee, x·y=k on
              CoinGecko&apos;s pool reserve).
            </Text>
            <View style={appStyles.between}>
              <Text style={appStyles.text}>Price now</Text>
              <Text style={appStyles.num}>{usd(s.priceUsd)}</Text>
            </View>
            <View style={appStyles.between}>
              <Text style={appStyles.text}>Entry</Text>
              <Text style={appStyles.num}>{usd(ride.entryPriceUsd)}</Text>
            </View>
            <View style={appStyles.between}>
              <Text style={appStyles.text}>Result</Text>
              <Text style={[appStyles.num, (pnl ?? 0) >= 0 ? appStyles.textSuccess : appStyles.textDanger]}>
                {pct(pnl)}
              </Text>
            </View>
            <View style={appStyles.between}>
              <Text style={appStyles.text}>Pool liquidity</Text>
              <Text style={appStyles.num}>{usd(s.liquidityUsd)}</Text>
            </View>
          </>
        ) : snap.error ? (
          <Text style={appStyles.textDanger}>{(snap.error as Error).message}</Text>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </View>

      {ride.replay ? null : (
        <JupiterSell
          ride={ride}
          fraction={swap ? 1 : fraction}
          onFraction={setFraction}
          estimateUsd={s ? s.exitUsd * (swap ? 1 : fraction) : null}
          sold={swap}
          onSold={async (r, soldSize) => {
            if (soldSize >= ride.size * 0.999) {
              setSwap(r)
              return
            }
            // A part sale: the ride stays open on the lock screen with what is left.
            const left = ride.size - soldSize
            const next: Ride = {
              ...ride,
              size: left,
              sales: [...(ride.sales ?? []), { signature: r.signature, explorer: r.explorer, outUsd: r.outUsd, size: soldSize, at: Date.now() }],
            }
            await saveRide(next)
            TaillightLive.setSize(left)
            setFraction(1)
            setPartNote(`Sold ${qty(soldSize)} ${ride.symbol} for ${usd(r.outUsd)}. The ride goes on with ${qty(left)} ${ride.symbol}.`)
          }}
        />
      )}
      {partNote ? (
        <View style={[appStyles.card, { borderColor: colors.up }]}>
          <Text style={appStyles.textSuccess}>{partNote}</Text>
          <Pressable style={appStyles.buttonGhost} onPress={() => router.replace('/ride')}>
            <Text style={appStyles.buttonGhostText}>Back to the ride</Text>
          </Pressable>
        </View>
      ) : null}

      {ride.replay ? null : (
        <View style={[appStyles.card, { backgroundColor: colors.cardHigh }]}>
          <Text style={appStyles.label}>What signing does</Text>
          <Text style={appStyles.muted}>
            Closes the ride and writes an end receipt to Solana devnet: the CoinGecko exit price, your result and the
            estimate. Taillight pays the fee. Selling is the separate step above: a real Jupiter swap on mainnet that
            only your wallet can sign.
          </Text>
        </View>
      )}

      {error ? <Text style={appStyles.textDanger}>{error}</Text> : null}
      <Pressable
        style={[appStyles.button, { opacity: busy || (!account && !ride.replay) ? 0.6 : 1 }]}
        disabled={busy || (!account && !ride.replay)}
        onPress={exit}
        testID="sign-exit"
      >
        <Text style={appStyles.buttonText}>
          {step === 'building'
            ? 'Preparing receipt…'
            : step === 'signing'
              ? 'Approve in your wallet…'
              : step === 'landing'
                ? 'Writing receipt to devnet…'
                : ride.replay
                  ? 'End replay'
                  : account
                    ? 'End ride · sign receipt'
                    : 'Connect a wallet first'}
        </Text>
      </Pressable>
      <Attribution source={s?.source} />
    </ScrollView>
  )
}

function Done({ ride, note, onClose }: { ride: Ride; note: string | null; onClose: () => void }) {
  const up = (ride.pnlPct ?? 0) >= 0
  return (
    <ScrollView style={appStyles.screen} contentContainerStyle={appStyles.scroll}>
      <View style={[appStyles.card, { borderColor: up ? colors.up : colors.down }]}>
        <Text style={appStyles.label}>Ride closed</Text>
        <Text style={appStyles.h2}>
          {qty(ride.size)} {ride.symbol} · {duration((ride.endedAt ?? Date.now()) - ride.startedAt)}
        </Text>
        <Text style={[appStyles.big, up ? appStyles.textSuccess : appStyles.textDanger]} testID="exit-result">
          {pct(ride.pnlPct)}
        </Text>
        <Text style={appStyles.muted}>
          {usd(ride.entryPriceUsd)} → {usd(ride.exitPriceUsd)} · exit estimate {usd(ride.exitUsd)}
        </Text>
      </View>
      {note ? (
        <View style={[appStyles.card, { borderColor: colors.warn }]}>
          <Text style={{ color: colors.warn }}>{note}</Text>
        </View>
      ) : null}
      {ride.swap ? (
        <Pressable style={appStyles.button} onPress={() => Linking.openURL(ride.swap!.explorer)} testID="swap-link">
          <Text style={appStyles.buttonText}>Sold for {usd(ride.swap.outUsd)} USDC · view on Explorer</Text>
        </Pressable>
      ) : null}
      {ride.exitReceipt ? (
        <Pressable
          style={appStyles.buttonGhost}
          onPress={() => Linking.openURL(ride.exitReceipt!.explorer)}
          testID="exit-receipt-link"
        >
          <Text style={appStyles.buttonGhostText}>End receipt on Solana Explorer (devnet)</Text>
        </Pressable>
      ) : null}
      {ride.entryReceipt ? (
        <Pressable style={appStyles.buttonGhost} onPress={() => Linking.openURL(ride.entryReceipt!.explorer)}>
          <Text style={appStyles.buttonGhostText}>Start receipt</Text>
        </Pressable>
      ) : null}
      <Pressable style={appStyles.button} onPress={onClose}>
        <Text style={appStyles.buttonText}>Done</Text>
      </Pressable>
      <Attribution source={ride.source} />
    </ScrollView>
  )
}

// The real exit: Jupiter quote for the whole ride into USDC on Solana mainnet. If the connected wallet holds the
// tokens, the wallet signs the swap on the phone and Jupiter lands it. Nothing moves without that signature.
function JupiterSell({
  ride,
  fraction,
  onFraction,
  estimateUsd,
  sold,
  onSold,
}: {
  ride: Ride
  fraction: number
  onFraction: (f: number) => void
  estimateUsd: number | null
  sold: (SwapResult & { outUsd: number }) | null
  onSold: (r: SwapResult & { outUsd: number }, soldSize: number) => void
}) {
  const { account, signTransaction } = useSeekerWallet()
  const [busy, setBusy] = useState<null | 'quote' | 'sign' | 'land'>(null)
  const [error, setError] = useState<string | null>(null)
  const size = fraction >= 1 ? ride.size : ride.size * fraction
  const q = useQuery({
    queryKey: ['exit-order', ride.token, size, account?.address],
    queryFn: () => api.exitOrder(ride.token, size, account?.address),
    enabled: !sold,
    refetchInterval: 20_000,
    retry: 1,
  })

  async function sell() {
    setError(null)
    try {
      setBusy('quote')
      // Fresh order straight from Jupiter, never through Taillight's server and never a stale one.
      const order = await sellOrder(ride.token, size, account!.address)
      setBusy('sign')
      const signed = await signTransaction(Base64.toUint8Array(order.transaction))
      setBusy('land')
      const r = await executeSell(Base64.fromUint8Array(signed), order.requestId)
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
      onSold({ ...r, outUsd: order.outUsd }, size)
    } catch (e: any) {
      const code = e?.code
      setError(
        code === 'request-declined' || code === 'cancelled' ? 'You declined in the wallet.' : String(e?.message ?? e),
      )
    } finally {
      setBusy(null)
    }
  }

  const o = q.data
  const gap = o && estimateUsd ? (o.outUsd / estimateUsd - 1) * 100 : null
  return (
    <View style={[appStyles.card, { borderColor: colors.accent }]} testID="jupiter-sell">
      <Text style={appStyles.label}>Sell on Solana mainnet · Jupiter</Text>
      {sold ? null : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[1, 0.5].map((f) => (
            <Pressable
              key={f}
              onPress={() => onFraction(f)}
              testID={f === 1 ? 'sell-all' : 'sell-half'}
              style={[appStyles.chip, fraction === f && appStyles.chipOn]}
            >
              <Text style={appStyles.chipText}>
                {f === 1 ? 'Sell all' : 'Sell half'}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {sold ? (
        <>
          <Text style={[appStyles.big, appStyles.textSuccess]}>{usd(sold.outUsd)}</Text>
          <Text style={appStyles.muted}>Sold into USDC. Now sign the end receipt below to close the ride.</Text>
          <Pressable style={appStyles.buttonGhost} onPress={() => Linking.openURL(sold.explorer)}>
            <Text style={appStyles.buttonGhostText}>Swap on Solana Explorer</Text>
          </Pressable>
        </>
      ) : o ? (
        <>
          <Text style={appStyles.big}>{usd(o.outUsd)}</Text>
          <Text style={appStyles.muted}>
            Real Jupiter quote for {qty(size)} {ride.symbol} into USDC
            {o.route.length ? ` via ${o.route.slice(0, 3).join(', ')}` : ''}, price impact{' '}
            {Math.abs(o.priceImpactPct).toFixed(2)}%.
            {gap !== null ? ` ${gap >= 0 ? '+' : ''}${gap.toFixed(1)}% vs our CoinGecko pool estimate.` : ''}
          </Text>
          {o.transaction ? (
            <Pressable
              style={[appStyles.button, { opacity: busy ? 0.6 : 1 }]}
              disabled={!!busy}
              onPress={sell}
              testID="jupiter-sell-button"
            >
              <Text style={appStyles.buttonText}>
                {busy === 'quote'
                  ? 'Getting a fresh quote…'
                  : busy === 'sign'
                    ? 'Approve the swap in your wallet…'
                    : busy === 'land'
                      ? 'Landing on mainnet…'
                      : `Sell ${qty(size)} ${ride.symbol} ≈ ${usd(o.outUsd)}`}
              </Text>
            </Pressable>
          ) : (
            <Text style={{ color: colors.warn }}>{o.note}</Text>
          )}
        </>
      ) : q.error ? (
        <Text style={appStyles.textDanger}>{(q.error as Error).message}</Text>
      ) : (
        <ActivityIndicator color={colors.accent} />
      )}
      {error ? <Text style={appStyles.textDanger}>{error}</Text> : null}
    </View>
  )
}
