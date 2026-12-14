# PROGRESS — Taillight (Long Tail: CoinGecko API hackathon, Seeker Mobile track)

Deadline 15 Dec 2026 23:59:59 UTC (16 Dec 05:29 IST). Target: submittable by 15 Dec ~22:00 IST.
Spec: `~/hackathons/coingecko-longtail-2026/research/IDEAS.md` (Taillight section).

## Done
- Repo from the official `expo-kit-minimal` template (Expo 58, RN 0.88, Seeker Connect), package `fun.exprmnts.taillight`. Private GitHub `nikhil-pn/taillight`.
- Server (`server/`, Vercel project `taillight`, https://taillight-app.vercel.app): CoinGecko proxy with a path allowlist, key only on the server
  (`COINGECKO_DEMO_KEY` / `COINGECKO_PRO_KEY`; without one it serves recorded responses in `server/fixtures/`, labelled "sample").
  Routes: `/api/trending`, `/api/token`, `/api/snapshot`, `/api/chart`, `/api/receipt` + `/api/submit` (devnet memo receipts,
  server pays the fee, wallet co-signs), `/api/seeker` (Seeker Genesis Token, mainnet read-only), `/api/health`. Unit tests: `cd server && npm test`.
- Fee payer `HyFVtqiHhTN1EadzM1yEm2tYXcvcC8dvMoJpfe9MBqK9` (devnet), key `~/.config/pi/taillight-feepayer.json`, saved in vault Wallets, set as Vercel env `FEE_PAYER_SECRET`.
- Native module `modules/taillight-live` (Kotlin): foreground service + ongoing lock-screen notification, polls `/api/snapshot`, alarms.
- Screens: home, pick (SKR / paste / CoinGecko trending), setup (security lines, size, alarms, sign start receipt), ride, exit (sign end receipt), history.
- Icons + dApp Store icon/banner (`tools/make-icons.py`), landing/privacy/terms pages on the server.

## Next
- Build the dev APK with the module, run on emulator `seeker` with fakewallet: connect, sign, ride, lock screen.
- Release keystore + signed release APK (arm64-v8a + x86_64), GitHub Release, cold install.
- README (judge path), screenshots, docs/VIDEO-SCRIPT.md.

## Blocked on the owner
- CoinGecko Demo API key → `vercel env add COINGECKO_DEMO_KEY production` then redeploy (until then the app shows recorded sample data).
- Devnet SOL for the fee payer: RPC airdrop is closed ("faucet is closed on this cluster"); use https://faucet.solana.com (GitHub login) for
  `HyFVtqiHhTN1EadzM1yEm2tYXcvcC8dvMoJpfe9MBqK9`. Until funded, receipts are signed by the wallet but cannot land (the app says so).
