# Superteam Earn submission (Long Tail, Seeker Mobile Apps track) — draft answers

Deadline: 15 Dec 2026 23:59:59 UTC (16 Dec 05:29 IST). One project, one track: **Seeker Mobile Apps** only.

Checklist before submitting
- [ ] Repo public: `gh repo edit nikhil-pn/taillight --visibility public --accept-visibility-change-consequences`
- [ ] Live CoinGecko key on the server (`/api/health` shows `"data":"demo"`, not `"fixture"`)
- [ ] Fee payer funded on devnet (`/api/health` shows `feePayerDevnetLamports` > 0)
- [ ] Release APK attached to the latest GitHub Release, README links work while logged out
- [ ] Video uploaded (≤ 3:00, public or unlisted), link pasted into the README and below

## Form fields

**Public GitHub repository**
https://github.com/nikhil-pn/taillight

**Demo video**
_YouTube link_

**Project name and one-line pitch**
Taillight — your open Solana trade pinned to the lock screen: live price, pool liquidity and "exit now ≈ $X" from
the CoinGecko API, with an alarm that rings when your line is crossed.

**What role does Coingecko API play in your project?**
It is the whole data layer. A Kotlin foreground service keeps one live notification on the lock screen and refreshes
it every 30 s (15 s for Seeker Genesis holders) from CoinGecko's onchain pool endpoint: price, pool reserve
(liquidity) and 5-minute buys and sells. From the reserve we compute "if you sold now ≈ $X" for the rider's size
(constant product plus fee, labelled as our estimate) and fire target, stop and "liquidity pulled" alarms. The picker
uses trending_pools, the setup screen uses tokens/{mint}?include=top_pools (to pick the deepest pool) and
tokens/{mint}/info (GT score, mint and freeze authority, top-10 holder share, honeypot flag), and the ride screen
draws a 60-minute sparkline from ohlcv/minute. The receipts written on Solana carry the CoinGecko price, fetched on
our server. All calls go through our own proxy, so no key is in the APK, and "Data by CoinGecko API" is on every
screen and in every notification.

**How does your project use Solana?**
Seeker Connect (Mobile Wallet Adapter) to connect and to sign at ride start and ride end. Each signature is a real
devnet Memo transaction with the ride's CoinGecko price, liquidity, exit estimate and result: our server builds it
and pays the fee, the wallet co-signs, so a judge with an empty wallet still gets an onchain receipt with an
Explorer link. The server reads mainnet to check for a Seeker Genesis Token (holders get a faster refresh), and SKR
is a one-tap ride. All prices and pools are Solana mainnet data.

**Team members' X handles**
@NikhilEth _(owner: confirm)_

**Any feedback on building with Coingecko API? (optional)**
The onchain pool endpoint is a great fit for a polling widget: one call gives price, reserve and recent buys and
sells, which is everything a lock-screen tracker needs. Two wishes: a reserve split per token (base and quote
amounts, not only reserve_in_usd) so exit estimates don't have to assume a 50/50 pool, and a lightweight batch
"pool snapshot" call so a phone with several open rides can refresh them in one request.
