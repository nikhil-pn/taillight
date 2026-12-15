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

- 14 Dec ~13:30 IST: **release APK verified on emulator `seeker` (Android 14) with fakewallet**: Seeker Connect authorize,
  start receipt signed, foreground service + ongoing notification ticking, alarm heads-up (Test alarm), Exit deep link,
  end receipt signed, ride closed. Screens in `docs/screenshots/`.
- Fixes from that run: live-ride channel is now `ride_live_v2` IMPORTANCE_DEFAULT with no sound (a LOW channel is
  "silent" and Android hides it on the lock screen); "Test the alarm" link + `testAlarm()`; exit screen keeps the
  receipt warning; server explains an empty fee payer (deployed). Root `vercel.json` turns off Git deploys (they
  built from the repo root and failed).
- Release signing: `plugins/with-release-signing.js` (env `TAILLIGHT_UPLOAD_*`), keystore `~/.config/pi/taillight-release.jks`,
  passwords in `~/.config/pi/taillight-keystore.env` (chmod 600). Never lose it: dApp Store updates need the same key.
- README (judge path, CoinGecko + Solana sections), `docs/VIDEO-SCRIPT.md`, `docs/SUBMISSION.md` written.

- 14 Dec ~14:15 IST: **signed release APK** (arm64-v8a + x86_64, cert SHA-256 3a79ee4b…b1db) cold-installed twice on a wiped
  emulator: connect, notification permission prompt, signed start receipt, lock-screen notification (collapsed +
  expanded), test alarm on the lock screen, exit + end receipt, all notifications cleared on end.
  **GitHub Release v1.0.0** has `taillight-1.0.0.apk` (sha256 935c6214…9d4b); copy in `~/hackathons/coingecko-longtail-2026/release/`.

- 15 Dec ~05:30 IST: **v1.1.0** after an independent judge panel scored v1.0.0 56/100. Added: real exit via
  Jupiter Swap V2 (`/api/exit`, quote + wallet-signed swap + execute), ride a token you hold (`/api/holdings`,
  mainnet RPC + CoinGecko tokens/multi), replay of a real crash (`/api/snapshot?replay=…`,
  `server/fixtures/replay-crash.json`), red full-screen-capable alarms with a Sell action, short lock-screen titles,
  `store/LISTING.md`. Release v1.1.0 published; tested on the emulator (replay alarm locked, SKR ride, Jupiter quote).

- 15 Dec ~06:00–07:30 IST: **CoinGecko Demo key live** (`/api/health` → `data: demo`; key in `~/.config/pi/coingecko.env` + Vercel env),
  **fee payer funded** (5 devnet SOL, faucet.solana.com via GitHub), **repo public**. **Attack suite** `server/scripts/attack.ts`
  (18 attacks, live server + devnet + APK; wallets `~/.config/taillight/attack-wallets.json`, saved in vault Wallets): all refused,
  log in `docs/security/`. It found and we fixed: exit receipt trusted the phone's entry price (now read from the start receipt on
  devnet), whale wallet crashed holdings (72-byte slices + 8 MB stream cap → 413), `step=abc` crashed the replay; also rate limit on
  receipts, stale-if-error CoinGecko cache, sell moved phone → Jupiter (server swap route removed), plain 409/400 receipt errors.
- 15 Dec ~07:30 IST: **v1.2.0** from the competitor scan (`~/hackathons/coingecko-longtail-2026/research/C3-rank.md`): Jupiter quote
  in the lock-screen card and the alarm (`/api/snapshot?quote=1`), **Sell all / Sell half** buttons (half keeps the ride open,
  `TaillightLive.setSize`), alarm rings until answered (FLAG_INSISTENT) + **Snooze 5 min** + spoken line (TextToSpeech),
  "on this trend the stop is ~N min away" line. README rewritten in the luckout.wtf format (Security section with the attack run).

## Build notes (read before building)
- Non-interactive shells have node 18: `export PATH=~/.nvm/versions/node/v24.14.1/bin:$PATH`, and `./gradlew --stop` if a daemon
  was started with the old PATH (bundle step fails with `configs.toReversed is not a function`).
- RAM: the emulator (3.5 GB) + Gradle OOM-killed the daemon. Stop the emulator while building, and use
  `-Dorg.gradle.workers.max=4 -Pkotlin.compiler.execution.strategy=in-process`.
- Release: `set -a; . ~/.config/pi/taillight-keystore.env; set +a; cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64`
- Emulator: `~/Android/Sdk/emulator/emulator -avd seeker -no-window -no-audio -no-snapshot -gpu swiftshader_indirect`;
  `adb shell locksettings set-disabled false` to get a real lock screen.

## Next
- Owner steps below, then: re-shoot `docs/screenshots/04-ride.png` + lock screen with live data and a landed receipt,
  record the video (`docs/VIDEO-SCRIPT.md`), paste its link in README + `docs/SUBMISSION.md`.
- Optional polish if time: live-ride title is truncated on the collapsed lock-screen card ("SKR $0.008561 ▲ +…").

## Blocked on the owner (in this order)
- Voice-over for the video (script in `docs/VIDEO-SCRIPT.md`).
- Submit on Superteam Earn (answers drafted in `docs/SUBMISSION.md`; confirm the X handle).
