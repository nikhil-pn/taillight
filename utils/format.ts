// Number formatting shared by every screen. Pure, unit-tested.

export function usd(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '$–'
  const a = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (a >= 1_000_000_000) return `${sign}$${(a / 1e9).toFixed(2)}B`
  if (a >= 1_000_000) return `${sign}$${(a / 1e6).toFixed(2)}M`
  if (a >= 10_000) return `${sign}$${(a / 1e3).toFixed(1)}K`
  if (a >= 1) return `${sign}$${a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  if (a === 0) return '$0'
  return `${sign}$${Number(a.toPrecision(4))
    .toString()
    .replace(/e-(\d+)$/, (_, e) => `e-${e}`)}`
}

export function pct(n: number | null | undefined, digits = 2): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '–'
  return `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(digits)}%`
}

export function qty(n: number): string {
  if (!Number.isFinite(n)) return '–'
  if (Math.abs(n) >= 1000) return Math.round(n).toLocaleString('en-US')
  return Number(n.toPrecision(6)).toString()
}

export function shortAddr(a: string, n = 4): string {
  return a.length > 2 * n + 1 ? `${a.slice(0, n)}…${a.slice(-n)}` : a
}

export function ago(ms: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - ms) / 1000))
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}

export function duration(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60000))
  if (m < 60) return `${m} min`
  return `${Math.floor(m / 60)}h ${m % 60}m`
}

/** Round a token amount for a USD budget at a price, so a "$50" preset gives a clean number of tokens. */
export function tokensForUsd(usdAmount: number, priceUsd: number): number {
  if (!(priceUsd > 0)) return 0
  const raw = usdAmount / priceUsd
  const mag = Math.pow(10, Math.max(0, Math.floor(Math.log10(raw)) - 2))
  return Math.round(raw / mag) * mag
}
