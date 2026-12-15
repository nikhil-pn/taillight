# Taillight demo video (2:45 target, hard limit 3:00)

Recorded from the Android emulator (or a phone) with fakewallet, screen captured with
`adb exec-out screenrecord --time-limit 180 /sdcard/demo.mp4` or scrcpy. Voice recorded separately and laid over.
Rule from the judges' lens: **the first 10 seconds are the lock screen**, with the ride already live.

Before recording: server has a live CoinGecko key (otherwise the notification says "Sample data"), the fee payer has
devnet SOL (so receipts land and the Explorer link opens), start **Ride a real crash** about 30 s before recording (the stop alarm fires ~40 s after start), and Do Not Disturb is off so the alarm sound and the spoken line play. The emulator must run **with audio** (no `-no-audio`) to capture them.

| Time | On screen | Voice (owner) |
|---|---|---|
| 0:00–0:12 | Locked phone, the live ride card: `ORDILINK ▼ −13.7%`, "REPLAY · CoinGecko". At ~0:06 the red **STOP ORDILINK** alarm drops in, ringing, and the phone **says** "Stop hit. Ordilink is down eleven percent." Burned caption: "Your trade, on your lock screen." | (let the phone's own voice play first, then) "My phone was locked, and it just told me my stop was hit. This is a real crash: ORDILINK fell forty-nine percent in thirty-five minutes yesterday, replayed from CoinGecko's minute candles." |
| 0:12–0:24 | Expand the alarm: **Sell all · Sell half · Snooze 5 min**. Expand the ride card: "On this trend the stop is ~3 min away", liquidity, "Data by CoinGecko API". | "It keeps ringing until I answer. It even saw the stop coming: on this trend, three minutes away." |
| 0:24–0:32 | Tap **Snooze 5 min**: the alarm stops, the card says "Alarm snoozed for 5 min". Unlock → home, one line over it: "Long-tail trades go wrong in minutes." | "Snooze, and it rings again if the price is still below my line. Alerts that ping once and vanish are useless here." |
| 0:32–0:42 | **Connect with Seeker** → wallet **Authorize** (under 2 s) → wallet card with the Genesis check. | "Connect once with Seeker Connect." |
| 0:42–1:05 | **Start a ride** → picker: **Ride a token you hold**, Replay, **Ride SKR**, trending pools → SKR setup: GT score, mint/freeze authority, top-10 holders, size, alarms. | "Start from a token I hold, SKR in one tap, or anything trending on CoinGecko, with CoinGecko's safety checks before I ride." |
| 1:05–1:22 | **Start ride · sign receipt** → wallet approve → ride screen → **Start receipt on devnet** → Explorer. | "My wallet signs a start receipt. Taillight pays the devnet fee, so even an empty wallet works." |
| 1:22–1:45 | Lock the phone: the live SKR card ticking, **"sell ≈ $8.42"** (wait for one refresh on camera), expanded: "Sell now ≈ $8.42 on Jupiter via …, our CoinGecko estimate $8.42". | "On the lock screen, live from CoinGecko, and what a sale actually pays right now: Jupiter's quote for my exact size." |
| 1:45–2:15 | Tap **Sell half** on the card → exit screen with **Sell half** selected, Jupiter quote for half. If the wallet holds the tokens and the owner OKs real money: **Sell** → wallet approve → "Sold … The ride goes on with …". Otherwise show the quote and the honest note. | "Sell half, two taps. The phone asks Jupiter directly and only my wallet signs: our server never touches the swap. The rest of the position keeps riding." |
| 2:15–2:30 | **End ride · sign receipt** → Ride closed, result, both receipt links. | "The end receipt takes my entry price from the start receipt on chain, so nobody can fake a win." |
| 2:30–2:45 | README Security section: the attack run scrolling (`✓ … refused: …`), then "github.com/nikhil-pn/taillight · APK in Releases". | "We attacked it ourselves: eighteen attacks on the live server, the chain and the APK, all refused. Taillight: your trade on your lock screen." |

Notes
- Keep every on-screen number real (live key on, or say "sample data" out loud if it is on screen).
- Don't show the fakewallet "SIMULATE …" buttons for long; tap Authorize quickly.
- Export 1080x1920 or 1080x2400, upload to YouTube as unlisted or public, paste the link into the README and the form.
