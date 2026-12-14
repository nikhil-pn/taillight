import { DappIdentity } from '@solana-mobile/seeker-connect-react-native'
import { createSolanaDevnet, SolanaCluster } from '@wallet-ui/react-native-kit'

// The proxy that holds the CoinGecko key and pays devnet receipt fees. Override at build time with
// EXPO_PUBLIC_TAILLIGHT_API (see .env.example). No API key is ever bundled into the app.
const SITE = 'https://taillight-app.vercel.app'

export class AppConfig {
  static identity: DappIdentity = { name: 'Taillight', uri: SITE, icon: 'icon.png' }
  static apiBase: string = (process.env.EXPO_PUBLIC_TAILLIGHT_API || SITE).replace(/\/$/, '')
  static site = SITE
  // Receipts (ride start / ride end) are written to devnet. Prices and pools are Solana mainnet data from CoinGecko.
  static cluster: SolanaCluster = createSolanaDevnet({ url: 'https://api.devnet.solana.com' })
  static skr = {
    mint: 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3',
    symbol: 'SKR',
  }
  static defaults = {
    targetPct: 10,
    stopPct: 5,
    liqDropPct: 25,
    intervalSec: 30,
    genesisIntervalSec: 15,
    maxMinutes: 360,
  }
}
