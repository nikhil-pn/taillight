# Taillight demo video (2:45 target, hard limit 3:00)

Recorded from the Android emulator (or a phone) with fakewallet, screen captured with
`adb exec-out screenrecord --time-limit 180 /sdcard/demo.mp4` or scrcpy. Voice recorded separately and laid over.
Rule from the judges' lens: **the first 10 seconds are the lock screen**, with the ride already live.

Before recording: server has a live CoinGecko key (otherwise the notification says "Sample data"), the fee payer has
devnet SOL (so receipts land and the Explorer link opens), start **Ride a real crash** about 30 s before recording (the stop alarm fires ~40 s after start), and Do Not Disturb is off so the alarm sound plays.

| Time | On screen | Voice (owner) |
|---|---|---|
| 0:00–0:12 | Locked phone, the live ride card: `ORDILINK ▼ −13.7%`, "REPLAY · CoinGecko", exit ≈ $85. At ~0:08 the **STOP −11.0% ORDILINK** alarm drops in red with the alarm sound. Burned caption: "Your trade, on your lock screen." | "This trade just hit my stop, and my phone was locked. This is a real crash: ORDILINK fell forty-nine percent in thirty-five minutes yesterday. Taillight is replaying CoinGecko's minute candles through the same engine." |
| 0:12–0:25 | Expand the alarm and the ride card: exit estimate, liquidity, "Data by CoinGecko API". | "Price, profit or loss, how much liquidity is in the pool, and what I'd get if I sold right now." |
| 0:25–0:35 | Unlock → home: one line of text over it, "Long-tail trades go wrong in minutes." | "Long-tail Solana tokens move in minutes. Alerts ping once and vanish. Taillight keeps the position in front of you." |
| 0:35–0:45 | **Connect with Seeker** → wallet **Authorize** (cut to under 2 s) → wallet card with the Genesis check. | "Connect once with Seeker Connect. Genesis Token holders get a faster refresh." |
| 0:45–1:10 | **Start a ride** → picker: **Ride a token you hold** (if the recording wallet holds tokens), Replay, **Ride SKR**, trending pools → SKR setup: GT score, mint/freeze authority, top-10 holders, size, alarms. | "Start from a token you actually hold, SKR in one tap, or anything trending on CoinGecko. Before you ride: CoinGecko's safety info." |
| 1:10–1:30 | **Start ride · sign receipt** → wallet approve → ride screen → **Start receipt on devnet** → Explorer. | "My wallet signs a start receipt. Taillight pays the devnet fee, so even an empty wallet works." |
| 1:30–1:50 | Lock the phone: the live SKR ride ticking on the lock screen (wait for one refresh on camera). | "It stays on the lock screen and refreshes from the CoinGecko API, with the app closed." |
| 1:50–2:25 | Tap **Sell** on the notification → exit screen: our estimate next to the **real Jupiter quote** ("via …, price impact …"). If the wallet holds the tokens: **Sell** → wallet approve → swap link (only with the owner's OK, real money). Otherwise show the quote and the honest note. | "Sell is real: a live Jupiter quote for my exact size, next to our estimate from the CoinGecko pool. One signature in my wallet and it's sold on mainnet." |
| 2:25–2:40 | **End ride · sign receipt** → Ride closed, result, receipt link. | "The ride closes with an end receipt on chain." |
| 2:40–2:50 | Home / Recent rides, then "github.com/nikhil-pn/taillight · APK in Releases". | "Taillight. Your trade on your lock screen. Native Android on CoinGecko and Solana." |

Notes
- Keep every on-screen number real (live key on, or say "sample data" out loud if it is on screen).
- Don't show the fakewallet "SIMULATE …" buttons for long; tap Authorize quickly.
- Export 1080x1920 or 1080x2400, upload to YouTube as unlisted or public, paste the link into the README and the form.
