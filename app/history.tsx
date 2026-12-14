import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { FlatList, Linking, Pressable, Text, View } from 'react-native'
import { Attribution } from '@/components/attribution'
import { appStyles, colors } from '@/constants/app-styles'
import { duration, pct, qty, usd } from '@/utils/format'
import { loadRides, Ride } from '@/utils/rides'

export default function History() {
  const [rides, setRides] = useState<Ride[]>([])
  useFocusEffect(
    useCallback(() => {
      loadRides().then((r) => setRides(r.filter((x) => x.endedAt)))
    }, []),
  )
  const wins = rides.filter((r) => (r.pnlPct ?? 0) > 0).length
  return (
    <FlatList
      style={appStyles.screen}
      contentContainerStyle={appStyles.scroll}
      data={rides}
      keyExtractor={(r) => r.id}
      ListHeaderComponent={
        rides.length ? (
          <Text style={appStyles.muted}>
            {rides.length} rides · {wins} in profit. Stored on this phone only.
          </Text>
        ) : (
          <Text style={appStyles.muted}>No finished rides yet.</Text>
        )
      }
      renderItem={({ item: r }) => (
        <View style={appStyles.card}>
          <View style={appStyles.between}>
            <Text style={appStyles.h2}>
              {qty(r.size)} {r.symbol}
            </Text>
            <Text style={[appStyles.num, (r.pnlPct ?? 0) >= 0 ? appStyles.textSuccess : appStyles.textDanger]}>
              {pct(r.pnlPct)}
            </Text>
          </View>
          <Text style={appStyles.muted}>
            {new Date(r.startedAt).toLocaleString()} · {duration((r.endedAt ?? 0) - r.startedAt)} · {r.poolName}
          </Text>
          <Text style={appStyles.muted}>
            {usd(r.entryPriceUsd)} → {usd(r.exitPriceUsd)} · exit est. {usd(r.exitUsd)}
          </Text>
          {(r.alarms ?? []).length ? (
            <Text style={{ color: colors.warn, fontSize: 13 }}>
              Alarms: {(r.alarms ?? []).map((a) => a.kind).join(', ')}
            </Text>
          ) : null}
          <View style={appStyles.row}>
            {r.entryReceipt ? (
              <Pressable onPress={() => Linking.openURL(r.entryReceipt!.explorer)}>
                <Text style={{ color: colors.accent, fontWeight: '700' }}>Start receipt</Text>
              </Pressable>
            ) : null}
            {r.exitReceipt ? (
              <Pressable onPress={() => Linking.openURL(r.exitReceipt!.explorer)}>
                <Text style={{ color: colors.accent, fontWeight: '700' }}>End receipt</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      )}
      ListFooterComponent={<Attribution />}
    />
  )
}
