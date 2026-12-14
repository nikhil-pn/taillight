// GET /api/health -> which data mode is on and whether receipts can be paid for. No secrets.
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { address } from '@solana/kit'
import { keyMode } from '../lib/cg.js'
import { json } from '../lib/http.js'
import { devnet, getFeePayer } from '../lib/solana.js'

export async function GET(): Promise<Response> {
  let feePayer: string | null = null
  let feePayerLamports: string | null = null
  try {
    feePayer = (await getFeePayer()).address
    feePayerLamports = String((await devnet().getBalance(address(feePayer)).send()).value)
  } catch {}
  const rec = join(process.cwd(), 'fixtures', 'RECORDED_AT')
  return json({
    ok: true,
    data: keyMode(),
    fixturesRecordedAt: existsSync(rec) ? readFileSync(rec, 'utf8').trim() : null,
    feePayer,
    feePayerDevnetLamports: feePayerLamports,
  })
}
