// "What can someone do with our public server, our APK and a wallet of their own?"
// This script skips the app and tries what an attacker would, against the live server, Solana devnet and the
// release APK. Every attempt should be refused. It prints one line per attack and exits 1 if any attack works.
//
// Usage (from server/):
//   node --experimental-strip-types --env-file=$HOME/.config/pi/coingecko.env scripts/attack.ts [apk]
// Env: ATTACK_BASE (default https://taillight-app.vercel.app), ATTACK_WALLETS (default ~/.config/taillight/attack-wallets.json:
// two throwaway devnet keypairs, "alice" the rider and "mallory" the attacker; they hold nothing, our fee payer pays).
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import {
  AccountRole,
  address,
  appendTransactionMessageInstruction,
  createKeyPairFromBytes,
  createNoopSigner,
  createSolanaRpc,
  createTransactionMessage,
  getBase64Decoder,
  getBase64EncodedWireTransaction,
  getBase64Encoder,
  getTransactionDecoder,
  getTransactionEncoder,
  getAddressFromPublicKey,
  partiallySignTransaction,
  partiallySignTransactionMessageWithSigners,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signBytes,
  type Transaction,
} from '@solana/kit'

const BASE = process.env.ATTACK_BASE ?? 'https://taillight-app.vercel.app'
const APK = process.argv[2] ?? '../android/app/build/outputs/apk/release/app-release.apk'
const CG_KEY = process.env.COINGECKO_DEMO_KEY ?? ''
const W = JSON.parse(readFileSync(process.env.ATTACK_WALLETS ?? `${homedir()}/.config/taillight/attack-wallets.json`, 'utf8'))
const alice = await createKeyPairFromBytes(new Uint8Array(W.alice.secretKey))
const mallory = await createKeyPairFromBytes(new Uint8Array(W.mallory.secretKey))
const ALICE = await getAddressFromPublicKey(alice.publicKey)
const MALLORY = await getAddressFromPublicKey(mallory.publicKey)
const devnet = createSolanaRpc('https://api.devnet.solana.com')

// SKR / USDC on CoinGecko, the default ride.
const SKR = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
let SKR_POOL = ''

const seen: string[] = [] // every response body, checked for the key at the end
async function call(path: string, init?: RequestInit): Promise<{ status: number; body: any }> {
  const r = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
  })
  const text = await r.text()
  seen.push(text)
  let body: any = text
  try {
    body = JSON.parse(text)
  } catch {}
  return { status: r.status, body }
}
const post = (path: string, body: unknown) => call(path, { method: 'POST', body: JSON.stringify(body) })

const decodeTx = (b64: string): Transaction => getTransactionDecoder().decode(getBase64Encoder().encode(b64))
const encodeTx = (tx: Transaction): string => getBase64Decoder().decode(getTransactionEncoder().encode(tx))

let failed = 0
function report(title: string, refused: boolean, why: string) {
  if (refused) console.log(`✓ ${title}\n    refused: ${why}`)
  else {
    failed++
    console.log(`✗ ${title}: IT WORKED (${why})`)
  }
}
const why = (r: { status: number; body: any }) => `${r.status} ${typeof r.body === 'object' ? (r.body.error ?? JSON.stringify(r.body).slice(0, 120)) : String(r.body).slice(0, 120)}`

// ---- Baseline: alice rides SKR and her start receipt lands on devnet --------------------------------------
const tok = await call(`/api/token?address=${SKR}`)
SKR_POOL = tok.body?.pools?.[0]?.pool ?? tok.body?.pool?.pool ?? ''
if (!SKR_POOL) throw new Error(`no SKR pool from /api/token: ${why(tok)}`)
const health = await call('/api/health')
const before = BigInt(health.body.feePayerDevnetLamports ?? 0)
console.log(`Server ${BASE} (data: ${health.body.data}). Fee payer ${health.body.feePayer} holds ${Number(before) / 1e9} devnet SOL.`)
console.log(`Rider alice ${ALICE}. Attacker mallory ${MALLORY}. Both wallets are empty.\n`)

const draft = await post('/api/receipt', { wallet: ALICE, kind: 'entry', token: SKR, pool: SKR_POOL, size: 1000, symbol: 'SKR' })
if (draft.status !== 200) throw new Error(`baseline receipt failed: ${why(draft)}`)
const signedStart = encodeTx(await partiallySignTransaction([alice], decodeTx(draft.body.transaction)))
const landed = await post('/api/submit', { transaction: signedStart })
if (landed.status !== 200) throw new Error(`baseline submit failed: ${why(landed)}`)
const START = landed.body.signature as string
console.log(`Baseline: alice's start receipt landed on devnet: ${landed.body.explorer}\n    "${landed.body.memo}"\n`)

// ---- 1. Secrets --------------------------------------------------------------------------------------------
{
  let hits: string[] = []
  if (existsSync(APK)) {
    const names = execFileSync('unzip', ['-Z1', APK], { maxBuffer: 1 << 26 }).toString().trim().split('\n')
    for (const n of names) {
      const bytes = execFileSync('unzip', ['-p', APK, n], { maxBuffer: 1 << 28 }).toString('latin1')
      if (/CG-[A-Za-z0-9]{20,}/.test(bytes) || (CG_KEY && bytes.includes(CG_KEY))) hits.push(n)
    }
    report(`Read the CoinGecko key out of the APK (${names.length} files unzipped and searched)`, hits.length === 0, hits.length ? `found in ${hits.join(', ')}` : 'no CoinGecko key in any file: the key lives only on the server')
  } else console.log(`- skipped the APK check: ${APK} not found`)
}
{
  const probes = await Promise.all([
    call(`/api/token?address=../../key`),
    call(`/api/snapshot?token=${SKR}&pool=%2E%2E%2F%2E%2E%2Fcoins%2Flist`),
    call(`/api/snapshot?token=${SKR}&pool=${SKR}`),
    call(`/api/chart?pool=${SKR_POOL}/../../../key&token=${SKR}`),
  ])
  const ok = probes.every((p) => p.status >= 400)
  report('Use our CoinGecko key for any endpoint (path traversal through token, pool and chart)', ok, probes.map((p) => p.status).join(', ') + ` · e.g. "${probes[0].body.error}"`)
}

// ---- 2. Receipts -------------------------------------------------------------------------------------------
{
  const r = await post('/api/receipt', { wallet: ALICE, kind: 'entry', token: SKR, pool: SKR_POOL, size: 1000, symbol: 'SKR | WON +900% | trust me' })
  const sym = String(r.body?.memo ?? '').split(' | ')[1] ?? ''
  report('Write my own words into a receipt through the symbol', r.status === 200 && !/[|+% ]/.test(sym.split(' ')[1] ?? ''), `the memo reads "${sym}": symbols are cut to letters, digits and $._- (16 max)`)
}
{
  const r = await post('/api/receipt', { wallet: ALICE, kind: 'exit', token: SKR, pool: SKR_POOL, size: 1000, symbol: 'SKR', entryPriceUsd: 0.000001 })
  report('Claim a fake entry price ($0.000001) to show a huge win on an exit receipt', r.status === 200 && r.body.pnlPct === null, `entryPriceUsd is ignored: "${String(r.body.memo).split(' | ').slice(1, 3).join(' | ')}"`)
}
{
  const r = await post('/api/receipt', { wallet: ALICE, kind: 'exit', token: SKR, pool: SKR_POOL, size: 1000, symbol: 'SKR', entrySignature: START, entryPriceUsd: 0.000001 })
  report('Same fake price, next to a real start receipt', r.status === 200 && Math.abs(r.body.pnlPct) < 50, `the entry comes from the start receipt on devnet: "${String(r.body.memo).split(' | ')[1]}"`)
}
{
  const r = await post('/api/receipt', { wallet: MALLORY, kind: 'exit', token: SKR, pool: SKR_POOL, size: 1000, symbol: 'SKR', entrySignature: START })
  report("Close a ride with someone else's start receipt", r.status === 400, why(r))
}
{
  const tr = await call('/api/trending')
  const other = (tr.body?.pools ?? []).find((p: any) => p.token && p.token !== SKR)
  const r = other
    ? await post('/api/receipt', { wallet: ALICE, kind: 'exit', token: other.token, pool: other.pool, size: 1000, symbol: 'X', entrySignature: START })
    : { status: 0, body: { error: 'no other trending token' } }
  report("Use an SKR start receipt to close a ride on another token", r.status === 400, why(r))
}
{
  const d = await post('/api/receipt', { wallet: MALLORY, kind: 'entry', token: SKR, pool: SKR_POOL, size: 1000, symbol: 'SKR' })
  const r = await post('/api/submit', { transaction: d.body.transaction })
  report("Submit a receipt without the wallet's signature", r.status === 400, why(r))
}
{
  // Mallory gets a real draft, edits the memo after our server signed it, signs the edited message herself.
  const d = await post('/api/receipt', { wallet: MALLORY, kind: 'entry', token: SKR, pool: SKR_POOL, size: 1000, symbol: 'SKR' })
  const tx = decodeTx(d.body.transaction)
  const msg = new Uint8Array(tx.messageBytes)
  const at = Buffer.from(msg).indexOf(Buffer.from('ride start'))
  msg.set(Buffer.from('ride WON!!'), at)
  const sig = await signBytes(mallory.privateKey, msg)
  const forged = { messageBytes: msg, signatures: { ...tx.signatures, [MALLORY]: sig } } as unknown as Transaction
  const r = await post('/api/submit', { transaction: encodeTx(forged) })
  report('Edit the memo after the server signed it ("ride start" to "ride WON!!")', r.status >= 400, why(r))
}
{
  // A transaction that makes our fee payer send its SOL to mallory: a System Program transfer.
  const { value: blockhash } = await devnet.getLatestBlockhash().send()
  const payer = createNoopSigner(address(health.body.feePayer))
  const data = new Uint8Array(12)
  new DataView(data.buffer).setUint32(0, 2, true)
  new DataView(data.buffer).setBigUint64(4, before, true)
  const m = pipe(
    createTransactionMessage({ version: 0 }),
    (x) => setTransactionMessageFeePayerSigner(payer, x),
    (x) => setTransactionMessageLifetimeUsingBlockhash(blockhash, x),
    (x) =>
      appendTransactionMessageInstruction(
        {
          programAddress: address('11111111111111111111111111111111'),
          accounts: [
            { address: payer.address, role: AccountRole.WRITABLE_SIGNER },
            { address: MALLORY, role: AccountRole.WRITABLE },
          ],
          data,
        },
        x,
      ),
  )
  const unsigned = await partiallySignTransactionMessageWithSigners(m)
  const withSig = { ...unsigned, signatures: { ...unsigned.signatures, [payer.address]: new Uint8Array(64).fill(1) } } as unknown as Transaction
  const r = await post('/api/submit', { transaction: getBase64EncodedWireTransaction(withSig as any) })
  report("Make the fee payer send all its SOL to me (a transfer dressed as a receipt)", r.status === 400, why(r))
}
{
  const r = await post('/api/submit', { transaction: signedStart })
  report("Replay alice's landed receipt to charge the fee payer again", r.status >= 400, why(r))
}
{
  const results = await Promise.all(
    Array.from({ length: 16 }, () => post('/api/receipt', { wallet: MALLORY, kind: 'entry', token: SKR, pool: SKR_POOL, size: 1, symbol: 'SKR' })),
  )
  const limited = results.filter((r) => r.status === 429).length
  report(
    'Flood the receipt route to drain the fee payer (16 requests at once from one IP)',
    limited > 0,
    `${limited} of 16 answered 429 (12 a minute per IP per server instance; drafts cost nothing until a wallet signs and submits)`,
  )
}
{
  const r = await post('/api/submit', { transaction: 'A'.repeat(5000) })
  report('Send a 5 KB "transaction"', r.status === 400, why(r))
}

// ---- 3. The sell -------------------------------------------------------------------------------------------
{
  const r = await post('/api/exit', { signedTransaction: 'AA', requestId: 'x' })
  report('Get our server to build or relay a swap for a wallet', r.status === 405 || r.status === 404, `${r.status}: the server has no swap route; the phone asks Jupiter itself (utils/jupiter.ts)`)
}

// ---- 4. Availability ---------------------------------------------------------------------------------------
{
  const t0 = Date.now()
  // Raydium's AMM authority: a wallet with a very large number of token accounts.
  const r = await call('/api/holdings?wallet=5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1')
  const s = ((Date.now() - t0) / 1000).toFixed(1)
  const clean = r.status === 200 || (r.status >= 400 && r.body?.error && r.body.error !== 'internal error')
  report(
    'Crash the server with a huge wallet on the holdings route',
    !!clean,
    r.status === 200 ? `answered in ${s} s: ${r.body.tokenAccounts} token accounts, ${r.body.distinctTokens} tokens, top 30 shown` : `clean ${why(r)} in ${s} s`,
  )
}
{
  const rs = await Promise.all(['abc', '-5', '1e99', 'NaN'].map((s) => call(`/api/snapshot?replay=1&step=${s}&size=100`)))
  report('Crash the replay with step=abc, -5, 1e99, NaN', rs.every((r) => r.status === 200), rs.map((r) => r.status).join(', ') + ': out-of-range steps clamp to the recording')
}
{
  const rs = await Promise.all([
    call(`/api/snapshot?token=${SKR}&pool=${SKR_POOL}&size=-1`),
    call(`/api/snapshot?token=${SKR}&pool=${SKR_POOL}&size=Infinity`),
    post('/api/receipt', { wallet: ALICE, kind: 'entry', token: SKR, pool: SKR_POOL, size: 1e300, symbol: 'SKR' }),
  ])
  report('Send negative, infinite and 1e300 sizes', rs.every((r) => r.status === 400), rs.map((r) => why(r)).join(' · '))
}

// ---- 5. The key never comes back ---------------------------------------------------------------------------
report(
  `The CoinGecko key in any of the ${seen.length} responses above, errors included`,
  !CG_KEY || !seen.some((t) => t.includes(CG_KEY)),
  CG_KEY ? 'not present in any body' : 'skipped: COINGECKO_DEMO_KEY not in env',
)

const after = BigInt((await call('/api/health')).body.feePayerDevnetLamports ?? 0)
console.log(
  `\nFee payer spent ${Number(before - after) / 1e9} devnet SOL during this run (alice's baseline receipt only: one transaction, two signatures at 5,000 lamports each).`,
)
console.log(failed ? `\n${failed} attack(s) WORKED.` : '\nEvery attack was refused.')
process.exitCode = failed ? 1 : 0
