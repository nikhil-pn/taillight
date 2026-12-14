import { SeekerConnectButton } from '@solana-mobile/seeker-connect-react-native'
import { useQuery } from '@tanstack/react-query'
import { Pressable, Text, View } from 'react-native'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { appStyles, colors } from '@/constants/app-styles'
import { api } from '@/utils/api'
import { shortAddr } from '@/utils/format'

/** The Seeker Genesis Token check (mainnet, read-only, on the server). Holders get a faster lock-screen refresh. */
export function useGenesis() {
  const { account } = useSeekerWallet()
  return useQuery({
    queryKey: ['seeker-genesis', account?.address],
    queryFn: () => api.seeker(account!.address),
    enabled: !!account,
    staleTime: 10 * 60_000,
    retry: 0,
  })
}

export function WalletCard() {
  const { account, connect, disconnect } = useSeekerWallet()
  const genesis = useGenesis()

  if (!account) {
    return (
      <View style={appStyles.card}>
        <Text style={appStyles.label}>Wallet</Text>
        <Text style={appStyles.muted}>
          Connect once. Each ride start and end is a receipt your wallet signs; Taillight pays the devnet fee.
        </Text>
        <SeekerConnectButton
          onPress={() => connect().catch(console.warn)}
          style={{ height: 56, marginTop: 4 }}
          testID="connect-with-seeker"
          theme="dark"
        />
      </View>
    )
  }
  return (
    <View style={appStyles.card}>
      <View style={appStyles.between}>
        <Text style={appStyles.label}>Wallet · devnet receipts</Text>
        <Pressable onPress={() => disconnect().catch(console.warn)} hitSlop={12}>
          <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '700' }}>Disconnect</Text>
        </Pressable>
      </View>
      <Text style={appStyles.num} testID="wallet-address">
        {shortAddr(account.address, 6)}
      </Text>
      <Text style={{ color: colors.faint, fontSize: 12 }}>
        {account.label !== account.address ? account.label : ''}
      </Text>
      <View style={[appStyles.row, { marginTop: 2 }]}>
        {genesis.isLoading ? (
          <Text style={appStyles.muted}>Checking for a Seeker Genesis Token…</Text>
        ) : genesis.data?.genesis ? (
          <Text style={{ color: colors.up, fontSize: 13, fontWeight: '700' }}>
            Seeker Genesis #{genesis.data.memberNumber} · lock screen refreshes every 15 s
          </Text>
        ) : genesis.isError ? (
          <Text style={appStyles.muted}>Genesis check unavailable right now</Text>
        ) : (
          <Text style={appStyles.muted}>No Seeker Genesis Token in this wallet (holders get a 15 s refresh)</Text>
        )}
      </View>
    </View>
  )
}
