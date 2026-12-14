// GET /api/seeker?wallet=<address> -> does this wallet hold a Seeker Genesis Token (mainnet)?
// Read-only. Uses Solana Mobile's own @solana-mobile/skr-genesis-token verifier.
import { address, createSolanaRpc } from '@solana/kit'
import { getSeekerGenesisTokens } from '@solana-mobile/skr-genesis-token'
import { HttpError } from '../lib/cg.js'
import { fail, json } from '../lib/http.js'
import { isAddress } from '../lib/ride.js'
import { MAINNET_RPC } from '../lib/solana.js'

export async function GET(req: Request): Promise<Response> {
  try {
    const wallet = new URL(req.url).searchParams.get('wallet')
    if (!isAddress(wallet)) throw new HttpError(400, 'wallet must be a Solana address')
    const rpc = createSolanaRpc(MAINNET_RPC)
    const tokens = await getSeekerGenesisTokens(rpc, address(wallet), { abortSignal: AbortSignal.timeout(8000) }).catch((e) => {
      throw new HttpError(502, `mainnet RPC: ${String(e?.message ?? e).slice(0, 160)}`)
    })
    const first = tokens[0]
    return json(
      {
        wallet,
        genesis: tokens.length > 0,
        mint: first?.mint ?? null,
        memberNumber: first ? String(first.memberNumber) : null,
        cluster: 'mainnet',
        perk: tokens.length > 0 ? 'Seeker Genesis holder: 15-second lock-screen refresh' : null,
      },
      { cacheSeconds: 300 },
    )
  } catch (e) {
    return fail(e)
  }
}
