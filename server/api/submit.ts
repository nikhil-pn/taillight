// POST /api/submit {transaction: base64} -> sends a wallet-signed Taillight receipt to devnet and waits for it.
import { HttpError } from '../lib/cg.js'
import { fail, json, rateLimit } from '../lib/http.js'
import { explorerTx, submitReceipt } from '../lib/solana.js'

export async function POST(req: Request): Promise<Response> {
  try {
    rateLimit(req, 'receipt submit', 12)
    const b = (await req.json().catch(() => ({}))) as Record<string, any>
    if (typeof b.transaction !== 'string' || b.transaction.length > 3000) throw new HttpError(400, 'transaction (base64) is required')
    const { signature, memo } = await submitReceipt(b.transaction)
    return json({ signature, memo, explorer: explorerTx(signature), cluster: 'devnet' })
  } catch (e) {
    return fail(e)
  }
}
