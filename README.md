<div align="center">

<img src="assets/images/icon.png" width="72" alt="Taillight logo" />

# Taillight

**Your open trade, pinned to the lock screen.**

Pick a Solana token, set a target, a stop and a "liquidity pulled" line, and lock your phone.<br />
Taillight keeps the trade on the lock screen with live CoinGecko data, rings when a line is crossed, and sells through Jupiter with one signature from your wallet.

**[Download the APK](https://github.com/nikhil-pn/taillight/releases/latest)** · [Site](https://taillight-app.vercel.app) · [Attack run](docs/security/attack-run-2026-12-15-v1.2.0.md) · Demo video: _link added at submission_

[![Release](https://img.shields.io/github/v/release/nikhil-pn/taillight)](https://github.com/nikhil-pn/taillight/releases/latest)
[![Data by CoinGecko API](https://img.shields.io/badge/data-CoinGecko%20API-8dc63f)](https://www.coingecko.com/en/api)
[![Solana](https://img.shields.io/badge/Solana-devnet%20receipts%20%C2%B7%20mainnet%20data%20%2B%20Jupiter-9945FF)](https://explorer.solana.com/tx/Vze6pDX5YoD6qHSNYGM7dPbLxjKmRSva8iZL6heuuqNF4fokQ52C2XQ3oaisaCY6CMh94iW7x5V19R2PnF4Q5HF?cluster=devnet)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

</div>

| Lock screen: a real crash, replayed, and the stop alarm | The live card: Jupiter's price and the trend to your stop | The alarm: Sell all, Sell half, Snooze | Sell half: a real Jupiter quote |
|---|---|---|---|
| ![replay stop alarm on the lock screen](docs/screenshots/10-replay-lockscreen-stop-v1.2.png) | ![expanded live ride card](docs/screenshots/08-live-card-jupiter-trend.png) | ![alarm with Sell all, Sell half and Snooze](docs/screenshots/09-alarm-sell-half-snooze.png) | ![exit screen with Sell half](docs/screenshots/11-exit-sell-half.png) |

Android 14 emulator, release APK v1.2.0, live CoinGecko and Jupiter data (15 Dec 2026). More in [`docs/screenshots/`](docs/screenshots/).

<p align="center">
<a href="#taillight-in-30-seconds">In 30 seconds</a> ·
<a href="#how-it-works">How it works</a> ·
<a href="#try-it">Try it</a> ·
<a href="#how-the-coingecko-api-is-used">CoinGecko API</a> ·
<a href="#how-solana-is-used">Solana</a> ·
<a href="#security">Security</a> ·
<a href="#repository">Repository</a>
</p>

## Taillight in 30 seconds

- **The trade lives on the lock screen.** One live notification, refreshed from the CoinGecko API every 30 seconds: price, profit or loss since entry, pool liquidity, and what a sale pays right now, quoted by Jupiter for your exact size.
- **It rings when it matters.** Target, stop and "liquidity pulled" lines. The alarm keeps ringing until you answer it, says what happened out loud ("Stop hit. SKR is down 12 percent."), and offers **Sell all**, **Sell half** or **Snooze 5 min**.
- **It sees a dump as it happens.** CoinGecko's trades for the pool give "biggest sell in the last 5 min: $4,000, 2.1% of the pool", and one wallet selling 2% or more of the pool rings its own alarm.
- **It sees the stop coming.** "On this trend the stop is ~6 min away", from a straight-line fit over the last few updates.
- **Selling takes one wallet signature, and only your wallet signs.** The phone asks Jupiter for the swap, Seeker Connect signs it, Jupiter lands it. Our server never sees or relays a swap. **Sell half** keeps the ride going with the rest.
- **Every ride has receipts.** A start and an end receipt on Solana devnet, signed by your wallet, fees paid by us. The end receipt takes the entry price from the start receipt on chain, never from the phone.
- **No wallet? Ride a real crash.** A token's real 49% fall on 14 Dec, played back from CoinGecko minute candles through the same lock-screen alarm, labelled REPLAY everywhere.

Built for the Long Tail hackathon (CoinGecko API x Superteam), **Seeker Mobile Apps** track. See [Hackathon notes](#hackathon-notes).

## Live

| What | Where |
|---|---|
| Android app (arm64-v8a + x86_64, release-signed) | [GitHub Releases](https://github.com/nikhil-pn/taillight/releases/latest) |
| Server (live CoinGecko data, the key stays here) | [taillight-app.vercel.app/api/health](https://taillight-app.vercel.app/api/health) |
| A real start receipt on devnet: 1000 SKR @ $0.008401 | [Vze6pDX5…Q5HF](https://explorer.solana.com/tx/Vze6pDX5YoD6qHSNYGM7dPbLxjKmRSva8iZL6heuuqNF4fokQ52C2XQ3oaisaCY6CMh94iW7x5V19R2PnF4Q5HF?cluster=devnet) |
| The matching end receipt: entry $0.008429 read from the start receipt on chain, −0.20% | [4dB6aL76…V6Myz](https://explorer.solana.com/tx/4dB6aL76wCXwiS99rLKHCj6Hiwv5CawYUYsFgJEeDQd2uSQbAiWmC9E58rnCN62cRUduGHtY5njVYuR7AEyV6Myz?cluster=devnet) (start: [H4huQZxh…uXR](https://explorer.solana.com/tx/H4huQZxhMSUsBK9u5nuXfYWBkDQXyTAbkTcZUN7zj5UKFZGduXQcF9SQh65SZXCUXRfbK7NBngbCHV9b6yBnXuR?cluster=devnet)) |
| Receipt fee payer (devnet) | [`HyFVtqiH…MqK9`](https://explorer.solana.com/address/HyFVtqiHhTN1EadzM1yEm2tYXcvcC8dvMoJpfe9MBqK9?cluster=devnet) |
| The attack suite, run against all of the above | [docs/security/attack-run-2026-12-15.md](docs/security/attack-run-2026-12-15.md) |
| Privacy and terms | [privacy](https://taillight-app.vercel.app/privacy.html) · [terms](https://taillight-app.vercel.app/terms.html) |

## How it works

```mermaid
flowchart LR
  A["Pick a token<br/>(CoinGecko)"] -->|"wallet signs"| B["Start receipt<br/>(devnet)"]
  B --> C["Lock screen ride<br/>every 30 s"]
  C -->|"line crossed"| D["Alarm rings<br/>until answered"]
  D -->|"Sell all / half"| E["Jupiter swap<br/>wallet signs"]
  E --> F["End receipt<br/>(devnet)"]
```

1. **Pick.** Your own tokens first (read from mainnet), then Seeker's SKR, then trending long-tail pools from CoinGecko, or paste a mint. Before you ride you see CoinGecko's token checks: GT score, mint and freeze authority, top-10 holder share.
2. **Start.** Pick a size and your lines. The server builds a memo transaction with the CoinGecko price it fetched itself, signs it as fee payer, your wallet co-signs, and it lands on devnet.
3. **Lock the phone.** A Kotlin foreground service polls our server, which asks CoinGecko for the pool and Jupiter for the sale price of your exact size. One notification shows it all and keeps going with the screen off and the app closed.
4. **Get told.** When a line is crossed, a separate red alarm rings until you tap it, sell or snooze, and reads the numbers out loud.
5. **Get out.** Sell all or half: the phone asks Jupiter for the swap, your wallet signs, Jupiter lands it. Then the end receipt, whose P/L is computed from the start receipt on chain.

## Try it

You need an Android phone or emulator (Android 10+). No SOL, no real wallet and no API key.

### 1. Without a wallet (1 minute)

1. Install the APK from [Releases](https://github.com/nikhil-pn/taillight/releases/latest) and open it. **You see** "Your open trade, pinned to the lock screen" and **Start a ride**.
2. Tap **Start a ride**, then **Ride a real crash**. **You see** the ride screen marked REPLAY, with the price falling one recorded minute every 4 seconds.
3. Lock the phone. **You see** the ride on the lock screen, then at −5% a red **STOP** alarm that keeps ringing, says "Stop hit" out loud, and offers Sell all, Sell half and Snooze.

### 2. With a wallet (about 5 minutes)

1. Install a wallet: on a Seeker use your Seeker wallet; elsewhere Solana Mobile's test wallet, [fakewallet](https://github.com/solana-mobile/mobile-wallet-adapter/releases/tag/v2.1.1) (`fakewallet-v1-debug.apk`).
2. Tap **Connect with Seeker** and approve. **You see** your address and **Start a ride**.
3. Tap **Start a ride**. **You see** your mainnet tokens first with real sizes (**Ride a token you hold**), then **Ride SKR** and trending pools.
4. Pick one, check the CoinGecko token info, pick a size and lines, tap **Start ride · sign receipt**, allow notifications and approve. **You see** a link to your start receipt on Solana Explorer.
5. Lock the phone. **You see** the ride on the lock screen: price, P/L, "sell ≈ $X" from Jupiter, liquidity. To hear an alarm without waiting for the market, tap **Test the alarm** at the bottom of the ride (it says TEST).
6. Tap **Sell half** or **Sell all** on the notification. **You see** the exit screen with a live Jupiter quote for that size next to our CoinGecko estimate. If the wallet holds the tokens on mainnet, **Sell** builds the swap and your wallet signs it; an empty test wallet just sees the quote.
7. Tap **End ride · sign receipt**. **You see** the result and links to both receipts.

### 3. Check it without a wallet

- **The lock-screen data, as the phone gets it** (CoinGecko pool + Jupiter quote for 1,000 SKR):

  ```sh
  curl -s "https://taillight-app.vercel.app/api/snapshot?token=SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3&pool=$(curl -s 'https://taillight-app.vercel.app/api/token?address=SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3' | jq -r .pool.pool)&size=1000&quote=1" \
    | jq '{poolName, priceUsd, liquidityUsd, exitUsd, jupiterOutUsd, jupiterRoute, source, attribution}'
  ```

  **You see** the pool, the CoinGecko price and liquidity, our x·y=k estimate (`exitUsd`) and Jupiter's real quote (`jupiterOutUsd`) a few cents apart, and `"source": "coingecko"`.
- **The crash replay, minute by minute:** `curl -s "https://taillight-app.vercel.app/api/snapshot?replay=1&step=30&token=x&pool=x&size=1000" | jq '{priceUsd, replay}'`. **You see** the recorded candle's price and time.
- **A receipt:** open the [start receipt above](https://explorer.solana.com/tx/Vze6pDX5YoD6qHSNYGM7dPbLxjKmRSva8iZL6heuuqNF4fokQ52C2XQ3oaisaCY6CMh94iW7x5V19R2PnF4Q5HF?cluster=devnet). **You see** two signers (our fee payer and the rider) and one memo: `Taillight ride start | 1000 SKR @ $0.008401 | pool liq $468688 | exit est $8.38 | token SKRbvo… | CoinGecko 2026-12-15T01:07Z`.
- **The attacks:** see [What an attacker can try](#what-an-attacker-can-try).

### 4. Run it locally

<details>
<summary>Build the app, run the server, run the tests and the attack suite</summary>

<br />

Needs Node 22+, JDK 17 and the Android SDK.

```sh
npm install
cp .env.example .env              # optional: EXPO_PUBLIC_TAILLIGHT_API to use your own server
npx expo prebuild -p android
npm run android                   # dev build on an emulator or phone
cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64   # release APK
```

Without the `TAILLIGHT_UPLOAD_*` variables (see [`plugins/with-release-signing.js`](plugins/with-release-signing.js)) the release is signed with the debug key; the published APK is signed with our release key.

```sh
cd server && npm install
npm test                          # ride math, units, receipt checks
npm run dev                       # local server on :3488 (server/scripts/dev.ts)
node --experimental-strip-types scripts/attack.ts   # the attack suite (needs devnet wallets, see the script's header)
# deploy: vercel deploy --prod, with COINGECKO_DEMO_KEY and FEE_PAYER_SECRET in the project env
```

Environment variables are listed in [`.env.example`](.env.example). Real keys live only in the Vercel project.

</details>

## How the CoinGecko API is used

The data drives every screen and the lock-screen notification. All calls go through our server ([`server/`](server/), Vercel functions), so **no API key is in the APK**. The server forwards only a short allowlist of paths ([`server/lib/cg.ts`](server/lib/cg.ts)), caches each for 15 to 300 s, and serves the last good answer for up to 5 minutes if CoinGecko is slow or rate-limits us.

| What you see | Endpoint (onchain, Solana network) |
|---|---|
| Trending long-tail pools on the picker | `/onchain/networks/solana/trending_pools?include=base_token` |
| Token price, its pools, the deepest pool the ride watches | `/onchain/networks/solana/tokens/{mint}?include=top_pools` |
| "Before you ride": GT score, mint/freeze authority, top-10 holder share, holders, honeypot flag | `/onchain/networks/solana/tokens/{mint}/info` |
| Every 30 s on the lock screen: price, pool reserve (liquidity), buys and sells in the last 5 min | `/onchain/networks/solana/pools/{pool}` |
| Biggest sell in the last 5 min (size and % of the pool) and the big-sell alarm | `/onchain/networks/solana/pools/{pool}/trades?trade_volume_in_usd_greater_than=100` |
| Sparkline of the last 60 one-minute closes against your entry | `/onchain/networks/solana/pools/{pool}/ohlcv/minute` |
| "Ride a token you hold": symbol, logo and USD value of each token in the wallet | `/onchain/networks/solana/tokens/multi/{mints}` |
| "Ride a real crash": 46 recorded one-minute candles, 14 Dec 2026 14:30–15:15 UTC | `/onchain/networks/solana/pools/{pool}/ohlcv/minute` (recorded once, [`server/fixtures/replay-crash.json`](server/fixtures/replay-crash.json)) |

**Two exit numbers.** "Sell ≈ $X" is Jupiter's quote for your exact size. Next to it, our own estimate from CoinGecko's pool reserve (constant product x·y=k plus the pool fee, [`server/lib/ride.ts`](server/lib/ride.ts), with tests). The estimate is the fallback when Jupiter doesn't answer within 3.5 s, and the gap between the two shows how far the pool's depth differs from a plain constant-product pool.

**Attribution.** "Data by CoinGecko API" is on every data screen and inside every notification.

## How Solana is used

- **Seeker Connect / Mobile Wallet Adapter.** Connect, sign the start and end receipts, sign the sale ([`components/seeker-wallet-provider.tsx`](components/seeker-wallet-provider.tsx), [`utils/use-receipt.ts`](utils/use-receipt.ts)).
- **Receipts on devnet.** The server builds a memo transaction with the price it fetched from CoinGecko, signs it as fee payer, the wallet co-signs, and the server checks it is exactly one memo with our fee payer before sending ([`server/lib/solana.ts`](server/lib/solana.ts)). The end receipt reads the start receipt from devnet and takes the entry price from it.
- **Selling on mainnet (Jupiter Swap API V2).** The phone asks Jupiter for an order selling your size into USDC with your wallet as taker, Seeker Connect signs it, and the phone sends it to Jupiter's execute endpoint ([`utils/jupiter.ts`](utils/jupiter.ts), `JupiterSell` in [`app/exit.tsx`](app/exit.tsx)). Our server only reads quotes; it has no route that builds or relays a swap.
- **Wallet holdings (mainnet, read-only RPC).** `getTokenAccountsByOwner` for SPL Token and Token-2022, reading only the first 72 bytes of each account, capped at 8 MB of answer ([`server/api/holdings.ts`](server/api/holdings.ts)).
- **Seeker Genesis Token (mainnet, read-only).** Holders get a 15-second lock-screen refresh instead of 30 s ([`server/api/seeker.ts`](server/api/seeker.ts), `@solana-mobile/skr-genesis-token`).
- **SKR.** One tap to ride Seeker's own token, priced from its deepest pool on CoinGecko.

## How the lock screen works

[`modules/taillight-live`](modules/taillight-live) is a small Expo native module in Kotlin. Starting a ride starts an Android **foreground service** (`dataSync` type). It polls `/api/snapshot`, redraws one ongoing notification, and keeps running with the screen locked and the app closed until you end the ride or it times out after 6 hours.

- **The ride card:** symbol and P/L in the title (it fits the collapsed lock-screen card), then price, "sell ≈ $X" from Jupiter and liquidity. Expanded: the trend line ("the stop is ~6 min away"), the Jupiter route, our CoinGecko estimate, liquidity change since start, buys and sells in 5 min, the biggest sell in 5 min, your lines, update time. Buttons: **Sell all**, **Sell half**, **End ride**.
- **The alarms:** target, stop, liquidity pulled, and a big sell (one wallet selling 2% of the pool or more, once per trade). Each is a separate red notification on its own high-importance channel, alarm sound, vibration, full-screen when Android allows it. It is marked insistent, so it keeps ringing until you act, and text-to-speech reads it out. Buttons: **Sell all**, **Sell half**, **Snooze 5 min** (it rings again in 5 minutes if the line is still crossed).
- **Sell half** opens the exit screen at half size. After the swap, the service keeps the ride open with the tokens that are left.
- A replay ride uses the same service with recorded candles, and its trend uses the candles' own times.

## Security

### What an attacker can try

[`server/scripts/attack.ts`](server/scripts/attack.ts) attacks the live server, Solana devnet and the release APK the way a stranger would: two empty devnet wallets (a rider, alice, and an attacker, mallory), no server keys. We ran it on 15 December 2026 (full log in [docs/security](docs/security/attack-run-2026-12-15.md)):

```text
Server https://taillight-app.vercel.app (data: demo). Fee payer HyFVtqiH…MqK9 holds 4.99999 devnet SOL.
Baseline: alice's start receipt landed on devnet: Vze6pDX5…Q5HF

✓ Read the CoinGecko key out of the APK (1262 files unzipped and searched)
    refused: no CoinGecko key in any file: the key lives only on the server
✓ Use our CoinGecko key for any endpoint (path traversal through token, pool and chart)
    refused: 400, 400, 404, 400 · e.g. "address must be a Solana mint address"
✓ Write my own words into a receipt through the symbol
    refused: the memo reads "1000 SKRWON900trustme @ $0.008401": symbols are cut to letters, digits and $._- (16 max)
✓ Claim a fake entry price ($0.000001) to show a huge win on an exit receipt
    refused: entryPriceUsd is ignored: "1000 SKR @ $0.008401 | no start receipt, so no P/L"
✓ Same fake price, next to a real start receipt
    refused: the entry comes from the start receipt on devnet: "1000 SKR @ $0.008401 (entry $0.008401 from receipt Vze6pDX5, -0.01%)"
✓ Close a ride with someone else's start receipt
    refused: 400 that start receipt was signed by another wallet
✓ Use an SKR start receipt to close a ride on another token
    refused: 400 that start receipt is for another token
✓ Submit a receipt without the wallet's signature
    refused: 400 the wallet signature is missing
✓ Edit the memo after the server signed it ("ride start" to "ride WON!!")
    refused: 400 devnet refused it: the signatures do not match the message (it was changed after signing) or it expired
✓ Make the fee payer send all its SOL to me (a transfer dressed as a receipt)
    refused: 400 not a Taillight receipt (instructions)
✓ Replay alice's landed receipt to charge the fee payer again
    refused: 409 this receipt is already on devnet (Vze6pDX5…), it cannot be sent twice
✓ Flood the receipt route to drain the fee payer (16 requests at once from one IP)
    refused: 9 of 16 answered 429 (12 a minute per IP per server instance; drafts cost nothing until a wallet signs and submits)
✓ Send a 5 KB "transaction"
    refused: 400 transaction (base64) is required
✓ Get our server to build or relay a swap for a wallet
    refused: 405: the server has no swap route; the phone asks Jupiter itself (utils/jupiter.ts)
✓ Crash the server with a huge wallet on the holdings route
    refused: clean 413 this wallet has too many token accounts to list on a phone (more than ~80,000) in 3.9 s
✓ Crash the replay with step=abc, -5, 1e99, NaN
    refused: 200, 200, 200, 200: out-of-range steps clamp to the recording
✓ Send negative, infinite and 1e300 sizes
    refused: 400 size must be a positive number of tokens (all three)
✓ The CoinGecko key in any of the 46 responses above, errors included
    refused: not present in any body

Fee payer spent 0.00001 devnet SOL during this run (alice's baseline receipt only).
Every attack was refused.
```

The suite exits non-zero if any attack works. Three of these were real bugs it found, now fixed: an exit receipt trusted the phone's entry price, a wallet with ~1M token accounts crashed the holdings route, and `step=abc` crashed the replay.

### What Taillight guarantees

- **No key in the app.** The CoinGecko key is a server environment variable. The APK has none (the suite unzips and searches every file), and no response carries it.
- **The server only asks CoinGecko what the app needs.** Paths are built from validated Solana addresses on an allowlist; anything else is refused before it reaches CoinGecko.
- **Receipts say what CoinGecko said, not what the phone said.** The server fetches the price itself. An end receipt's entry price and P/L come from a start receipt on devnet that the same wallet signed for the same token; without one, the receipt says "no P/L". The symbol is cut to 16 safe characters.
- **The fee payer only pays for receipts.** It signs a transaction only if it is exactly one memo instruction with our fee payer and the wallet as signer. A transfer, an extra instruction, a missing wallet signature or an edited memo is refused, and a landed receipt can't be sent twice.
- **Money moves only when your wallet signs, on your phone.** The swap goes from the phone to Jupiter and back. Our server has no swap route, holds no user keys and never sees the signed swap.
- **Bad input gets a clear 4xx, not a crash.** Sizes, steps, addresses and huge wallets are checked; the holdings route streams the RPC answer and stops at 8 MB.

### What you trust us for

- **The numbers on the lock screen.** They come from our server (CoinGecko and Jupiter through it). A compromised server could show you wrong prices and fire alarms late or early. It still couldn't move your tokens: only your wallet signs a sale, and the wallet shows what it signs.
- **The rate limit is per server instance.** 12 receipt requests a minute per IP on each warm Vercel instance, not a global count. The fee payer holds only devnet SOL, so the worst case is drained test funds and receipts pausing until we top it up.
- **The receipt history.** Receipts are on devnet, which keeps history but is a test network and can be reset.
- **The Genesis Token perk** reads the wallet's mainnet tokens through `@solana-mobile/skr-genesis-token`. It has not been tried with a real Genesis holder.
- **The trend line is a straight-line guess** over the last few updates. Markets don't move in straight lines; it says "on this trend", and it hides itself when there is no clear trend.

## Tests

- `npm test` (app, Vitest: units, formatting) and `cd server && npm test` (ride math, token-account decoding, receipt checks).
- [`server/scripts/attack.ts`](server/scripts/attack.ts): 18 attacks on the live server, devnet and the APK ([run log](docs/security/attack-run-2026-12-15.md)).
- [`e2e/fakewallet.sh`](e2e/fakewallet.sh) drives the wallet flows against fakewallet on an emulator.
- Checked by hand on an Android 14 emulator with fakewallet and the v1.2.0 release APK (15 Dec): connect; a start receipt and an end receipt that read the entry from it (links in [Live](#live)); the lock-screen card with Jupiter's price, the trend line and the biggest sell; the test alarm with Sell all, Sell half and Snooze; Snooze silencing it; Sell half opening a half-size Jupiter quote; the replay stop alarm on the lock screen.

## Repository

```text
app/                    screens: home, pick, setup, ride, exit, history (Expo Router)
modules/taillight-live/ the Kotlin foreground service: lock-screen ride, alarm, voice, trend
utils/                  API client, Jupiter sale (phone to Jupiter), receipts, formatting
components/             Seeker Connect wallet provider, attribution
server/api/             Vercel functions: trending, token, snapshot, chart, holdings, exit quote, receipt, submit, seeker, health
server/lib/             CoinGecko proxy and cache, ride math, receipts and checks, Jupiter quotes, replay
server/scripts/         attack.ts (the attack suite), dev.ts (local server)
server/fixtures/        recorded CoinGecko responses (the crash replay, sample-data mode)
docs/                   screenshots, security run logs, submission notes, video script
store/                  dApp Store listing, icon and banner
```

## Limits, honestly

- **A signed mainnet sale has not been run yet.** It needs real tokens, so it is the owner's call. With an empty wallet, Jupiter returns the quote but no transaction, and the app stops there with "this wallet does not hold that many tokens", before the wallet is asked to sign. The order and execute calls follow Jupiter's Swap API V2 docs.
- **Seeker Connect is authorized on devnet**, because the receipts are devnet transactions. The mainnet sale is signed in that same session. A wallet that checks the cluster before signing may warn. This was tested only with Solana Mobile's fakewallet on an emulator, not with a real wallet on a phone.
- In a replay the pool's liquidity stays at its recorded value (CoinGecko has no per-minute reserve history), so the liquidity alarm is off there. The price path is real.
- A notification refreshing every 30 s uses some battery; rides end on their own after 6 hours.
- Not yet on the Solana dApp Store: the APK is on GitHub Releases, and the store listing is ready in [`store/`](store/).

## Hackathon notes

- **Event:** Long Tail hackathon (CoinGecko API x Superteam), Seeker Mobile Apps track, December 2026.
- **Built from:** `npx solana-mobile@latest create` with the `expo-kit-minimal` template (Expo 58, React Native 0.88). Everything else, including the native module, the server and the attack suite, was written during the event; the commit history shows the order.

## License

Apache-2.0 (from the Solana Mobile template), see [LICENSE](LICENSE). Market data by [CoinGecko API](https://www.coingecko.com/en/api).
