# Taillight

**Your open trade, pinned to the lock screen.** Pick a Solana token, set a target, a stop and a "liquidity pulled"
alarm, sign a start receipt with your wallet, and lock your phone. Taillight keeps one live notification on the lock
screen, refreshed from the CoinGecko API every 30 seconds: price, profit or loss since entry, pool liquidity and
**what you would get if you sold now**. When a line is crossed, it rings. Tap **Sell**: a real Jupiter quote for
your exact size, a swap your wallet signs, then the end receipt. No wallet? **Ride a real crash**: a recorded
49% drop played through the same lock-screen alarm.

Built for the Long Tail hackathon (CoinGecko API x Superteam), **Seeker Mobile Apps** track. Native Android
(Expo 58 / React Native 0.88, scaffolded with `npx solana-mobile@latest create` from the `expo-kit-minimal`
template) with a Kotlin foreground service. Wallet flow through **Seeker Connect** (Mobile Wallet Adapter).

- APK: [GitHub Releases](https://github.com/nikhil-pn/taillight/releases/latest) (`taillight-1.1.0.apk`, arm64-v8a + x86_64, release-signed)
- Site, privacy and terms: https://taillight-app.vercel.app
- Demo video (3 min): _link added at submission_

| Lock screen: real crash replay + stop alarm | Pick: your tokens, replay, SKR, trending | Exit: real Jupiter quote | Replay ride |
|---|---|---|---|
| ![replay alarm on the lock screen](docs/screenshots/07-replay-lockscreen-alarm.png) | ![pick](docs/screenshots/02c-pick-holdings-replay.png) | ![exit with Jupiter quote](docs/screenshots/06b-exit-jupiter.png) | ![replay ride](docs/screenshots/07b-replay-ride.png) |

More in [`docs/screenshots/`](docs/screenshots/) (connect, picker, setup with CoinGecko token info, heads-up alarm, exit).
Taken on an Android 14 emulator with fakewallet (v1.1.0). The replay prices are real recorded CoinGecko candles; the
SKR exit shows the recorded sample price next to a live Jupiter quote, taken before the server had a live CoinGecko key.

## Why a phone

Long-tail Solana trades go wrong in minutes: liquidity gets pulled, sellers pile in. Today you watch by reopening a
DEX tab again and again; alert apps tell you once and are gone. Taillight puts the position on the surface you look
at 100 times a day, the lock screen, the way a ride-hailing app shows your driver. That surface only exists on a
phone.

## Judge path (3 steps, about 5 minutes)

You need an Android phone or emulator (Android 10+). No SOL, no real wallet and no API key are needed.

**Fastest look (1 minute, no wallet):** open Taillight, tap **Start a ride**, then **Ride a real crash**, and lock
the phone. ORDILINK's real 49% fall on 14 Dec plays back one minute every 4 s from CoinGecko minute candles, and
the stop alarm fires on the lock screen at −5%. Every screen and the notification say **REPLAY**.

1. **Install** the APK from [Releases](https://github.com/nikhil-pn/taillight/releases/latest) and a wallet:
   on a Seeker use your Seeker wallet; elsewhere install Solana Mobile's test wallet,
   [fakewallet](https://github.com/solana-mobile/mobile-wallet-adapter/releases/tag/v2.1.1)
   (`fakewallet-v1-debug.apk`). If you have several wallets, Android asks which one to use: pick any.
2. **Connect and start a ride.** Open Taillight, tap **Connect with Seeker**, approve in the
   wallet. Tap **Start a ride**. If your wallet holds tokens on mainnet they are listed first (**Ride a token you
   hold**, real size filled in); otherwise tap **Ride SKR** (or any trending pool, or paste a mint). Check the CoinGecko
   token info (GT score, mint and freeze authority, top-10 holders), pick a size, tap
   **Start ride · sign receipt**, allow notifications when Android asks, and approve the signature.
3. **Lock the phone.** The ride sits on the lock screen and updates every 30 s. To see an alarm without waiting for
   the market, unlock, scroll to the bottom of the ride and tap **Test the alarm** (it is labelled as a test). Tap
   **Sell** on the alarm or the ride. The exit screen shows a live **Jupiter quote** for your exact size next to
   our estimate; if the wallet really holds the tokens on mainnet, **Sell** builds the swap and your wallet signs
   it (a judge's empty wallet just sees the quote). Then **End ride · sign receipt**. Past rides are listed under **Recent rides** on the home screen.

The start and end receipts are devnet Memo transactions: your wallet signs, the Taillight server pays the fee, so
an empty wallet works. Each receipt has a link to Solana Explorer.

## How the CoinGecko API is used

The data drives every screen and the lock-screen notification. All calls go through our server
([`server/`](server/), Vercel functions) so **no API key is in the APK**; the server only forwards a short
allowlist of paths ([`server/lib/cg.ts`](server/lib/cg.ts)) and caches each one for 15 to 300 s.

| What you see | Endpoint (onchain, Solana network) |
|---|---|
| Trending long-tail pools on the picker | `/onchain/networks/solana/trending_pools?include=base_token` |
| Token price, its pools, the deepest pool the ride watches | `/onchain/networks/solana/tokens/{mint}?include=top_pools` |
| "Before you ride": GT score, mint/freeze authority, top-10 holder share, holders, honeypot flag | `/onchain/networks/solana/tokens/{mint}/info` |
| Every 30 s: price, pool reserve (liquidity), buys and sells in the last 5 min | `/onchain/networks/solana/pools/{pool}` |
| Sparkline of the last 60 one-minute closes against your entry | `/onchain/networks/solana/pools/{pool}/ohlcv/minute` |
| "Ride a token you hold": symbol, logo and USD value of each SPL token in the wallet | `/onchain/networks/solana/tokens/multi/{mints}` |
| "Ride a real crash": 46 recorded one-minute candles of ORDILINK/WBTC, 14 Dec 2026 14:30–15:15 UTC | `/onchain/networks/solana/pools/{pool}/ohlcv/minute` (recorded once, [`server/fixtures/replay-crash.json`](server/fixtures/replay-crash.json)) |

**Exit estimate.** "If you sold now ≈ $X" is our own calculation from the pool's reserve in USD (constant product
x·y=k plus the pool fee), labelled as an estimate everywhere, not a CoinGecko field and not a quote
([`server/lib/ride.ts`](server/lib/ride.ts), with tests). The exit screen puts a real Jupiter quote next to it and
shows the gap, because x·y=k is only an approximation for concentrated-liquidity pools.

**Attribution.** "Data by CoinGecko API" is on every data screen and inside every notification.

**Sample-data mode.** If the server has no key, it serves real CoinGecko responses recorded once
([`server/fixtures/`](server/fixtures/)) and the app says "Sample data" on screen and in the notification. Nothing
is invented.

## How Solana is used

- **Seeker Connect / Mobile Wallet Adapter**: connect, then sign a transaction at ride start and at ride end
  ([`components/seeker-wallet-provider.tsx`](components/seeker-wallet-provider.tsx),
  [`utils/use-receipt.ts`](utils/use-receipt.ts)).
- **Onchain receipts (devnet)**: the server builds a Memo transaction holding the CoinGecko price, pool liquidity,
  exit estimate and result, signs it as fee payer, the wallet co-signs, the server checks it is exactly one memo
  with our fee payer and sends it ([`server/lib/solana.ts`](server/lib/solana.ts)). The price is fetched on the
  server, not taken from the phone.
- **Real exit on mainnet (Jupiter Swap API V2)**: the server asks Jupiter for an order selling the ride's exact
  size into USDC with the wallet as taker; if the wallet holds the tokens, Jupiter returns an unsigned swap, the
  wallet signs it through Seeker Connect, and Jupiter lands it ([`server/lib/jup.ts`](server/lib/jup.ts),
  [`server/api/exit.ts`](server/api/exit.ts), `JupiterSell` in [`app/exit.tsx`](app/exit.tsx)). Nothing moves
  without the wallet's signature on the phone. The swap link is kept with the ride.
- **Wallet holdings (mainnet, read-only RPC)**: `getTokenAccountsByOwner` for SPL Token and Token-2022, so a ride
  starts from a real position ([`server/api/holdings.ts`](server/api/holdings.ts)).
- **Seeker Genesis Token** (mainnet, read-only): holders get a 15-second lock-screen refresh instead of 30 s
  ([`server/api/seeker.ts`](server/api/seeker.ts), using `@solana-mobile/skr-genesis-token`).
- **SKR**: one tap to ride Seeker's own token, priced from its deepest Solana pool on CoinGecko.
- Prices, pools, holdings and the swap are Solana **mainnet**; receipts are on **devnet** so an empty wallet
  still gets one.

## How the lock screen works

[`modules/taillight-live`](modules/taillight-live) is a small Expo native module in Kotlin. Starting a ride
starts an Android **foreground service** (`dataSync` type) that polls `/api/snapshot` on our server, redraws one
ongoing notification (price, P/L, liquidity change, exit estimate, buys and sells, your alarm lines, a ride timer)
and, when a target, stop or liquidity line is crossed, posts a separate red alarm (alarm sound, vibration,
full-screen when Android allows it, its own notification group) with a **Sell or exit** action. A replay ride uses
the same service with recorded candles instead of live polls. It keeps running with the screen locked and the app closed, until you end the ride or it
times out after 6 hours. State is kept in SharedPreferences so the app reopens on the live ride.

## Run it yourself

```bash
npm install
cp .env.example .env              # optional: EXPO_PUBLIC_TAILLIGHT_API to use your own server
npx expo prebuild -p android
npm run android                   # dev build on an emulator or phone (needs Node 22+, JDK 17, Android SDK)
```

Release APK:

```bash
cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64
```

Without the `TAILLIGHT_UPLOAD_*` variables (see [`plugins/with-release-signing.js`](plugins/with-release-signing.js))
the release is signed with the debug key; the published APK is signed with our release key.

Server:

```bash
cd server && npm install && npm test   # ride math and receipt checks
npm run dev                             # local server on :3488 (server/scripts/dev.ts)
# deploy: vercel deploy --prod (set COINGECKO_DEMO_KEY and FEE_PAYER_SECRET in the project env)
```

Environment variables are listed in [`.env.example`](.env.example). Real keys live only in the Vercel project.

## Tests

- `npm test` (app, Vitest) and `cd server && npm test` (ride math, receipt validation).
- [`e2e/fakewallet.sh`](e2e/fakewallet.sh) drives the template's wallet flows against fakewallet on an emulator.
- Checked by hand on an Android 14 emulator with fakewallet: connect, sign the start receipt, ride on the lock
  screen, alarm, exit and sign the end receipt (screenshots above).

## Limits, honestly

- The swap is real mainnet money, so it was tested up to the signature with a wallet that holds no tokens (Jupiter
  answers with the quote and "insufficient funds"); the demo does not spend funds.
- In a replay the pool's liquidity is held at its recorded value (the API has no per-minute reserve history), so
  the liquidity alarm is off there; the price path is real.
- The exit estimate assumes a constant-product pool; concentrated-liquidity pools can differ.
- A notification refreshing every 30 s uses some battery; rides end on their own after 6 hours.

## License

Apache-2.0 (from the Solana Mobile template), see [LICENSE](LICENSE). Market data by [CoinGecko API](https://www.coingecko.com/en/api).
