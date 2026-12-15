# Attack run on the v1.2.0 release APK, 15 Dec 2026

Output of `server/scripts/attack.ts ~/…/taillight-1.2.0.apk` against the live server, Solana devnet and the published v1.2.0 APK (sha256 `1822b257…075ec0075b`, release certificate SHA-256 `3a79ee4b…b17b1db`).

```text
Server https://taillight-app.vercel.app (data: demo). Fee payer HyFVtqiHhTN1EadzM1yEm2tYXcvcC8dvMoJpfe9MBqK9 holds 4.99994 devnet SOL.
Rider alice 6LTr9oEj6C4eXsxGSv4FGK1anhKaEAquZFbQu7LKqQ4N. Attacker mallory EQpTW2NjBsJQJoc2FW4Ho4wQabViLcDxG2UrLkBBHYcm. Both wallets are empty.

Baseline: alice's start receipt landed on devnet: https://explorer.solana.com/tx/yzXwpMG71iuhdSjhjiSXwVt3Nb5uAemBU8CTUUDMjv3mvsNQdNXBYLspbc7iyGBLkFtyWUorBfsqwFKcDR6yU8F?cluster=devnet
    "Taillight ride start | 1000 SKR @ $0.008368 | pool liq $469521 | exit est $8.35 | token SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3 | CoinGecko 2026-12-15T01:52Z"

✓ Read the CoinGecko key out of the APK (1262 files unzipped and searched)
    refused: no CoinGecko key in any file: the key lives only on the server
✓ Use our CoinGecko key for any endpoint (path traversal through token, pool and chart)
    refused: 400, 400, 404, 400 · e.g. "address must be a Solana mint address"
✓ Write my own words into a receipt through the symbol
    refused: the memo reads "1000 SKRWON900trustme @ $0.008368": symbols are cut to letters, digits and $._- (16 max)
✓ Claim a fake entry price ($0.000001) to show a huge win on an exit receipt
    refused: entryPriceUsd is ignored: "1000 SKR @ $0.008368 | no start receipt, so no P/L"
✓ Same fake price, next to a real start receipt
    refused: the entry comes from the start receipt on devnet: "1000 SKR @ $0.008368 (entry $0.008368 from receipt yzXwpMG7, -0.00%)"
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
    refused: 409 this receipt is already on devnet (yzXwpMG7…), it cannot be sent twice
✓ Flood the receipt route to drain the fee payer (16 requests at once from one IP)
    refused: 9 of 16 answered 429 (12 a minute per IP per server instance; drafts cost nothing until a wallet signs and submits)
✓ Send a 5 KB "transaction"
    refused: 400 transaction (base64) is required
✓ Get our server to build or relay a swap for a wallet
    refused: 405: the server has no swap route; the phone asks Jupiter itself (utils/jupiter.ts)
✓ Crash the server with a huge wallet on the holdings route
    refused: clean 413 this wallet has too many token accounts to list on a phone (more than ~80,000) in 4.0 s
✓ Crash the replay with step=abc, -5, 1e99, NaN
    refused: 200, 200, 200, 200: out-of-range steps clamp to the recording
✓ Send negative, infinite and 1e300 sizes
    refused: 400 size must be a positive number of tokens · 400 size must be a positive number of tokens · 400 size must be a positive number of tokens
✓ The CoinGecko key in any of the 46 responses above, errors included
    refused: not present in any body

Fee payer spent 0.00001 devnet SOL during this run (alice's baseline receipt only: one transaction, two signatures at 5,000 lamports each).

Every attack was refused.
```
