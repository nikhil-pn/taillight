# Taillight demo video (2:45 target, hard limit 3:00)

Recorded from the Android emulator (or a phone) with fakewallet, screen captured with
`adb exec-out screenrecord --time-limit 180 /sdcard/demo.mp4` or scrcpy. Voice recorded separately and laid over.
Rule from the judges' lens: **the first 10 seconds are the lock screen**, with the ride already live.

Before recording: server has a live CoinGecko key (otherwise the notification says "Sample data"), the fee payer has
devnet SOL (so receipts land and the Explorer link opens), a ride on a trending long-tail token has been running for
a few minutes, and Do Not Disturb is off so the alarm sound plays.

| Time | On screen | Voice (owner) |
|---|---|---|
| 0:00–0:12 | Locked phone. The Taillight notification: `PUNCH $0.00187 ▼ −3.10%`, "Exit now ≈ $48.20 · liq $306K", the ride timer counting. Wait for one refresh so the numbers change on camera. | "This is my trade. I'm not in any app. It's on my lock screen, updating every thirty seconds from the CoinGecko API." |
| 0:12–0:25 | Expand the notification: liquidity change since start, buys vs sells in the last 5 minutes, alarm lines, "Data by CoinGecko API". | "Price, profit since I entered, how much liquidity is left in the pool, and what I'd actually get if I sold right now." |
| 0:25–0:40 | Title card or plain text over the lock screen: "Long-tail trades go wrong in minutes." | "Long-tail Solana tokens move in minutes. Liquidity gets pulled. Today you keep reopening a DEX tab. Alerts ping once and disappear. Taillight keeps the position in front of you." |
| 0:40–1:05 | Unlock → Taillight home → **Connect with Seeker** → fakewallet **Authorize** → back, wallet card shows the address and the Seeker Genesis check. | "Connect once with Seeker Connect. On a Seeker, Genesis Token holders get a faster, fifteen-second refresh." |
| 1:05–1:30 | **Start a ride** → picker: trending Solana pools from CoinGecko, **Ride SKR** at the top → pick one → setup screen: GT score, mint and freeze authority, top-10 holders. | "Pick a token: what's trending on CoinGecko, SKR in one tap, or paste a mint. Before you ride, CoinGecko's token info: score, mint and freeze authority, how much the top ten wallets hold." |
| 1:30–1:50 | Pick $50, show "Selling it all now ≈ $49.86 (0.27% impact)", alarms +10 / −5 / liquidity −25. **Start ride · sign receipt** → fakewallet **Authorize** → ride screen. | "Set a target, a stop, and a liquidity alarm. Start the ride. My wallet signs a receipt; Taillight pays the devnet fee, so even an empty wallet works." |
| 1:50–2:05 | Ride screen: big price, sparkline with the entry line, "If you sold now", tap **Start receipt on devnet** → Explorer shows the memo. | "The receipt is a real Solana transaction with the CoinGecko price in it." |
| 2:05–2:25 | Lock the phone. Ride on the lock screen. Then the alarm: heads-up, sound, red, "Stop hit · … Exit now ≈ $…" (a real one if the market moved; otherwise use **Test the alarm**, and say it's a test). | "When a line is crossed, it rings, even with the phone locked." (If test: "Here I'm firing a test alarm so you can see it.") |
| 2:25–2:40 | Tap **Exit** on the alarm → exit screen with the estimate → **End ride · sign receipt** → Ride closed, result, end receipt link. | "Tap Exit, sign, and the ride closes with an end receipt: exit price and result, on chain." |
| 2:40–2:50 | Back to home / History, then the site URL and "github.com/nikhil-pn/taillight · APK in Releases". | "Taillight. Your trade on your lock screen. Native Android, built on the CoinGecko API and Solana. The APK is in the repo." |

Notes
- Keep every on-screen number real (live key on, or say "sample data" out loud if it is on screen).
- Don't show the fakewallet "SIMULATE …" buttons for long; tap Authorize quickly.
- Export 1080x1920 or 1080x2400, upload to YouTube as unlisted or public, paste the link into the README and the form.
