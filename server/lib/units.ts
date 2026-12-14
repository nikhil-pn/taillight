// Pure helpers with no imports, so they are easy to test.
/** Whole-token size -> base units as a decimal string, without floating point drift past 15 digits. */
export function toBaseUnits(size: number, decimals: number): string {
  if (!Number.isFinite(size) || size <= 0) throw new RangeError('size must be positive')
  const [int, frac = ''] = size.toFixed(Math.min(decimals, 12)).split('.')
  const s = (int + frac.padEnd(decimals, '0').slice(0, decimals)).replace(/^0+/, '')
  return s || '0'
}

