// One-minute closes as thin columns (CoinGecko pool OHLCV). No chart library: plain Views stay light.
import { View } from 'react-native'
import { colors } from '@/constants/app-styles'
import type { Candle } from '@/utils/api'

export function Sparkline({ candles, entry, height = 72 }: { candles: Candle[]; entry?: number; height?: number }) {
  if (candles.length < 2) return <View style={{ height }} />
  const closes = candles.map((c) => c.c)
  const values = entry ? [...closes, entry] : closes
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || max * 0.001 || 1
  const y = (v: number) => ((v - min) / span) * (height - 6) + 3
  const up = closes[closes.length - 1] >= (entry ?? closes[0])
  return (
    <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap: 1 }}>
      {entry ? (
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: y(entry),
            height: 1,
            backgroundColor: colors.muted,
            opacity: 0.5,
          }}
        />
      ) : null}
      {closes.map((c, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: Math.max(2, y(c)),
            backgroundColor: up ? colors.up : colors.down,
            opacity: 0.35 + (0.65 * i) / closes.length,
            borderTopLeftRadius: 2,
            borderTopRightRadius: 2,
          }}
        />
      ))}
    </View>
  )
}
