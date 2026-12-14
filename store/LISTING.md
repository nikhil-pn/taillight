# Solana dApp Store listing (ready to paste into the Publisher Portal)

Publishing path (docs.solanamobile.com/dapp-store/publishing-cli): create the app in the **Publisher Portal**, mint its
App NFT, then push each signed release APK with the `dapp-store` CLI (`npm i -g @solana-mobile/dapp-store-cli`,
`DAPP_STORE_API_KEY` + `--keypair`). Minting on mainnet costs a little SOL, so it is done by the publisher by hand.

| Field | Value |
|---|---|
| App name | Taillight |
| Package | `fun.exprmnts.taillight` |
| Version | 1.1.0 (versionCode 2), release-signed, cert SHA-256 `3a79ee4b…b1db` (same key for every update) |
| Category | Finance / Trading tools |
| Short description (≤ 80) | Your open Solana trade, live on the lock screen, with alarms and a one-tap exit. |
| Website | https://taillight-app.vercel.app |
| Privacy policy | https://taillight-app.vercel.app/privacy |
| Terms | https://taillight-app.vercel.app/terms |
| Icon | `store/icon-512.png` (512×512) |
| Banner | `store/banner-1200x600.png` |
| Screenshots | `docs/screenshots/` (lock screen, alarm, ride, pick, exit) |
| Languages | English |
| Testing instructions | Start a ride → Ride a real crash, lock the phone, wait ~40 s for the stop alarm. No wallet or SOL needed. |

## Long description

Taillight pins your open Solana trade to the Android lock screen, the way a ride-hailing app shows your driver.
Pick a token you hold (or any trending CoinGecko pool, or SKR), set a target, a stop and a "liquidity pulled"
alarm, and lock your phone. One live notification keeps the price, your P/L, the pool's liquidity and what you
would get if you sold now up to date. When a line is crossed it rings like an alarm; tap **Sell** for a live
Jupiter quote and a swap your wallet signs. Start and end receipts go on chain through Seeker Connect.
Seeker Genesis Token holders get a faster refresh. Market data by CoinGecko API.

## Checklist before submitting

- [ ] Publisher account + App NFT minted in the Publisher Portal (publisher's wallet, mainnet SOL)
- [x] Release APK signed with the upload key (not debug), versionCode bumped for each release
- [x] Icon 512, banner 1200×600, screenshots
- [x] Privacy policy and terms URLs live
- [x] No API keys in the APK (CoinGecko key stays on the server)
