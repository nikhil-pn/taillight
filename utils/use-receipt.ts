// Ride receipts on devnet: the proxy builds a memo transaction and pays its fee, the wallet co-signs it through
// Seeker Connect (Mobile Wallet Adapter), and the proxy lands it. Works with an empty wallet.
import { Base64 } from 'js-base64'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { api, ReceiptDraft } from '@/utils/api'
import type { Receipt } from '@/utils/rides'

export type ReceiptStep = 'idle' | 'building' | 'signing' | 'landing' | 'done' | 'error'

export function useReceipt() {
  const { account, signTransaction } = useSeekerWallet()

  /**
   * Returns the draft (always, so the ride can still use the server's CoinGecko price) and the landed receipt,
   * or an error message if the wallet declined or devnet refused it.
   */
  async function sign(
    body: Omit<Parameters<typeof api.receipt>[0], 'wallet'>,
    onStep: (s: ReceiptStep) => void,
  ): Promise<{ draft: ReceiptDraft; receipt: Receipt | null; error: string | null; signed: boolean }> {
    if (!account) throw new Error('Connect a wallet first')
    onStep('building')
    const draft = await api.receipt({ ...body, wallet: account.address })
    onStep('signing')
    let signed: Uint8Array
    try {
      signed = await signTransaction(Base64.toUint8Array(draft.transaction))
    } catch (e: any) {
      onStep('error')
      return { draft, receipt: null, error: walletError(e), signed: false }
    }
    onStep('landing')
    try {
      const r = await api.submit(Base64.fromUint8Array(signed))
      onStep('done')
      return {
        draft,
        receipt: { signature: r.signature, explorer: r.explorer, memo: r.memo },
        error: null,
        signed: true,
      }
    } catch (e: any) {
      onStep('error')
      return { draft, receipt: null, error: String(e?.message ?? e), signed: true }
    }
  }

  return { sign, account }
}

function walletError(e: any): string {
  const code = e?.code
  if (code === 'request-declined' || code === 'authorization-declined') return 'You declined in the wallet.'
  if (code === 'no-wallet-found') return 'No Solana wallet app found on this phone.'
  if (code === 'cancelled') return 'Cancelled.'
  return String(e?.message ?? e)
}
