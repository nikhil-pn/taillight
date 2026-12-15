// Devnet receipts: the server pays the fee, the user's wallet co-signs the memo. A judge with an empty
// Fake Wallet can therefore still put a real receipt on chain.
import {
  address,
  appendTransactionMessageInstruction,
  createKeyPairSignerFromBytes,
  createNoopSigner,
  createSolanaRpc,
  createTransactionMessage,
  getBase58Encoder,
  getBase64Encoder,
  getBase64EncodedWireTransaction,
  getCompiledTransactionMessageDecoder,
  getTransactionDecoder,
  partiallySignTransactionMessageWithSigners,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  type KeyPairSigner,
  type Signature,
} from '@solana/kit'
import { getAddMemoInstruction, MEMO_PROGRAM_ADDRESS } from '@solana-program/memo'
import { HttpError } from './cg.js'
import { base58 } from './units.js'

export const DEVNET_RPC = process.env.DEVNET_RPC || 'https://api.devnet.solana.com'
export const MAINNET_RPC = process.env.MAINNET_RPC || 'https://api.mainnet-beta.solana.com'

let feePayer: Promise<KeyPairSigner> | undefined
export function getFeePayer(): Promise<KeyPairSigner> {
  if (!process.env.FEE_PAYER_SECRET) throw new HttpError(503, 'receipts are off: FEE_PAYER_SECRET is not set on the server')
  feePayer ??= createKeyPairSignerFromBytes(new Uint8Array(JSON.parse(process.env.FEE_PAYER_SECRET)))
  return feePayer
}

export function devnet() {
  return createSolanaRpc(DEVNET_RPC)
}

/** Build a memo transaction: fee payer = our server (signed here), memo signer = the user's wallet (signs on the phone). */
export async function buildReceipt(wallet: string, memo: string): Promise<{ transaction: string; feePayer: string }> {
  const payer = await getFeePayer()
  const user = createNoopSigner(address(wallet))
  const { value: blockhash } = await devnet().getLatestBlockhash({ commitment: 'confirmed' }).send()
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(payer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstruction(getAddMemoInstruction({ memo, signers: [user] }), m),
  )
  const tx = await partiallySignTransactionMessageWithSigners(message)
  return { transaction: getBase64EncodedWireTransaction(tx), feePayer: payer.address }
}

/**
 * Accept a transaction back from the phone only if it is one of ours: our fee payer, memo instructions only,
 * every signature present. Our own signature already covers the message, so the wallet cannot change it.
 */
export async function submitReceipt(base64: string): Promise<{ signature: string; memo: string }> {
  const payer = await getFeePayer()
  let tx
  try {
    tx = getTransactionDecoder().decode(getBase64Encoder().encode(base64))
  } catch {
    throw new HttpError(400, 'not a transaction')
  }
  const decoded = getCompiledTransactionMessageDecoder().decode(tx.messageBytes)
  if (decoded.version !== 0 || !('instructions' in decoded)) throw new HttpError(400, 'not a Taillight receipt (version)')
  const msg = decoded
  if (msg.staticAccounts[0] !== payer.address) throw new HttpError(400, 'not a Taillight receipt (fee payer)')
  if (msg.instructions.length !== 1 || msg.staticAccounts[msg.instructions[0].programAddressIndex] !== MEMO_PROGRAM_ADDRESS)
    throw new HttpError(400, 'not a Taillight receipt (instructions)')
  const sigs = Object.entries(tx.signatures)
  if (sigs.length < 2 || sigs.some(([, s]) => !s)) throw new HttpError(400, 'the wallet signature is missing')
  const memo = new TextDecoder().decode(msg.instructions[0].data ?? new Uint8Array())

  const rpc = devnet()
  const signature = await rpc
    .sendTransaction(getBase64EncodedWireTransaction(tx), { encoding: 'base64', preflightCommitment: 'confirmed' })
    .send()
    .catch(async (e: any) => {
      const detail = String(e?.context?.__serverMessage ?? e?.message ?? e)
      // kit errors carry an encoded code, not the RPC text, so check the payer's balance to tell the cases apart.
      const lamports = await rpc.getBalance(payer.address).send().then((r) => r.value).catch(() => null)
      if (lamports === BigInt(0) || /insufficient|no record of a prior credit|AccountNotFound/i.test(detail))
        throw new HttpError(503, "Taillight's devnet fee payer is out of SOL, so the signed receipt could not be written.")
      // The first signature is the transaction id: if it is already on chain, this is a replay.
      const id = base58(tx.signatures[payer.address] ?? new Uint8Array(64))
      const seen = await rpc.getSignatureStatuses([id as Signature], { searchTransactionHistory: true }).send().catch(() => null)
      if (seen?.value?.[0]) throw new HttpError(409, `this receipt is already on devnet (${id.slice(0, 8)}…), it cannot be sent twice`)
      if (Number(e?.context?.__code ?? e?.context?.code) === -32002 || /-32002|signature/i.test(detail))
        throw new HttpError(400, 'devnet refused it: the signatures do not match the message (it was changed after signing) or it expired')
      throw new HttpError(502, `devnet rejected the receipt: ${detail.slice(0, 160)}`)
    })
  // Wait up to ~20 s for confirmation; the caller can still check the explorer if this times out.
  for (let i = 0; i < 20; i++) {
    const { value } = await rpc.getSignatureStatuses([signature as Signature]).send()
    const st = value[0]
    if (st?.err) throw new HttpError(502, `receipt failed on devnet: ${JSON.stringify(st.err)}`)
    if (st?.confirmationStatus === 'confirmed' || st?.confirmationStatus === 'finalized') break
    await new Promise((r) => setTimeout(r, 1000))
  }
  return { signature, memo }
}

export function explorerTx(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`
}

/**
 * Read a ride's start receipt back from devnet and return the entry price written in it. The exit receipt uses
 * this price, never one sent by the phone, so nobody can write a made-up P/L into a Taillight receipt.
 * The start receipt must carry our fee payer, the same wallet's signature and the same token.
 */
export async function readEntryReceipt(signature: string, wallet: string, token: string): Promise<{ priceUsd: number; at: string }> {
  if (!/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(signature)) throw new HttpError(400, 'entrySignature is not a transaction signature')
  const payer = await getFeePayer()
  const tx: any = await devnet()
    .getTransaction(signature as Signature, { encoding: 'json', maxSupportedTransactionVersion: 0, commitment: 'confirmed' })
    .send()
    .catch(() => null)
  if (!tx) throw new HttpError(400, 'the start receipt is not on devnet')
  if (tx.meta?.err) throw new HttpError(400, 'the start receipt failed on devnet')
  const m = tx.transaction.message
  const keys: string[] = m.accountKeys
  const signers = keys.slice(0, m.header.numRequiredSignatures)
  if (keys[0] !== payer.address) throw new HttpError(400, 'not a Taillight start receipt (fee payer)')
  if (!signers.includes(wallet)) throw new HttpError(400, 'that start receipt was signed by another wallet')
  const ix = m.instructions.find((i: any) => keys[i.programIdIndex] === MEMO_PROGRAM_ADDRESS)
  if (!ix) throw new HttpError(400, 'not a Taillight start receipt (no memo)')
  const memo = new TextDecoder().decode(getBase58Encoder().encode(ix.data))
  if (!memo.startsWith('Taillight ride start')) throw new HttpError(400, 'not a Taillight start receipt')
  if (!memo.includes(`token ${token}`)) throw new HttpError(400, 'that start receipt is for another token')
  const price = Number(/ @ \$([0-9.eE+-]+) /.exec(memo)?.[1])
  if (!Number.isFinite(price) || price <= 0) throw new HttpError(400, 'the start receipt has no price')
  return { priceUsd: price, at: new Date(Number(tx.blockTime ?? 0) * 1000).toISOString() }
}
