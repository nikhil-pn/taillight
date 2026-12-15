// Pure helpers with no imports, so they are easy to test.
/** Whole-token size -> base units as a decimal string, without floating point drift past 15 digits. */
export function toBaseUnits(size: number, decimals: number): string {
  if (!Number.isFinite(size) || size <= 0) throw new RangeError('size must be positive')
  const [int, frac = ''] = size.toFixed(Math.min(decimals, 12)).split('.')
  const s = (int + frac.padEnd(decimals, '0').slice(0, decimals)).replace(/^0+/, '')
  return s || '0'
}


const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
/** Base58 encoding of 32 bytes (a Solana address). */
export function base58(bytes: Uint8Array): string {
  let n = 0n
  for (const b of bytes) n = n * 256n + BigInt(b)
  let s = ''
  while (n > 0n) {
    s = B58[Number(n % 58n)] + s
    n /= 58n
  }
  for (const b of bytes) {
    if (b !== 0) break
    s = '1' + s
  }
  return s
}

/** The first 72 bytes of an SPL token account (base64): mint, owner, amount (u64 little-endian). */
export function decodeTokenAccount(b64: string): { mint: string; owner: string; amount: bigint } | null {
  const b = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
  if (b.length < 72) return null
  let amount = 0n
  for (let i = 71; i >= 64; i--) amount = amount * 256n + BigInt(b[i])
  return { mint: base58(b.subarray(0, 32)), owner: base58(b.subarray(32, 64)), amount }
}

/** Base units -> whole tokens as a number (display precision is enough here). */
export function uiAmount(raw: bigint, decimals: number): number {
  const d = 10n ** BigInt(decimals)
  return Number(raw / d) + Number(raw % d) / Number(d)
}
