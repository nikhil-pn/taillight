// CoinGecko attribution, shown next to the data on every screen that displays it (attribution guide).
import { Linking, Pressable, Text, View } from 'react-native'
import { colors } from '@/constants/app-styles'

export function Attribution({
  onchain = true,
  source,
}: {
  onchain?: boolean
  source?: 'coingecko' | 'fixture' | 'replay'
}) {
  return (
    <View style={{ alignItems: 'center', gap: 4, paddingVertical: 8 }}>
      <Pressable
        onPress={() => Linking.openURL('https://www.coingecko.com/en/api/?utm_source=taillight&utm_medium=referral')}
      >
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          Data by{' '}
          <Text style={{ color: colors.text, fontWeight: '700', textDecorationLine: 'underline' }}>CoinGecko API</Text>
        </Text>
      </Pressable>
      {onchain ? (
        <Pressable
          onPress={() => Linking.openURL('https://www.geckoterminal.com/?utm_source=taillight&utm_medium=referral')}
        >
          <Text style={{ color: colors.faint, fontSize: 11 }}>On-chain data: GeckoTerminal</Text>
        </Pressable>
      ) : null}
      {source === 'fixture' ? <SampleBadge /> : null}
      {source === 'replay' ? (
        <Text style={{ color: colors.warn, fontSize: 11, textAlign: 'center' }}>
          Replay: real CoinGecko minute candles of a crash on 14 Dec 2026, played back one minute per tick
        </Text>
      ) : null}
    </View>
  )
}

export function SampleBadge() {
  return (
    <Text style={{ color: colors.warn, fontSize: 11, textAlign: 'center' }}>
      Sample data: real CoinGecko responses recorded once, because the server has no live key yet
    </Text>
  )
}
