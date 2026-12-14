import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { exitEstimate, poolSnapshot, deepestPool, securityLines, isAddress } from './ride.ts'

const SKR = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
const tok = JSON.parse(readFileSync(new URL(`../fixtures/token-${SKR}.json`, import.meta.url), 'utf8'))

test('exit estimate: tiny size has ~fee-only impact', () => {
  const e = exitEstimate(100, 1, 1_000_000)
  assert.ok(e.impactPct > 0.25 && e.impactPct < 0.3, String(e.impactPct))
})

test('exit estimate: selling half the quote side loses about a third', () => {
  const e = exitEstimate(500_000, 1, 1_000_000, 0)
  assert.equal(Math.round(e.exitUsd), 250_000)
  assert.equal(Math.round(e.impactPct), 50)
})

test('exit estimate: zero liquidity returns zero, never NaN', () => {
  const e = exitEstimate(10, 2, 0)
  assert.equal(e.exitUsd, 0)
  assert.equal(e.impactPct, 100)
})

test('deepest pool of SKR from the recorded CoinGecko response', () => {
  const p = deepestPool(tok)
  assert.equal(p.attributes.address, 'VY1ZQXjqBwvuWgVfTfhqanJe96GGoQrX7xZZDrWPGiT')
  const s = poolSnapshot(p, SKR)
  assert.equal(s.side, 'base')
  assert.ok(s.priceUsd > 0 && s.liquidityUsd > 100_000)
})

test('quote-side token flips buys and sells', () => {
  const pool = { attributes: { address: 'x', quote_token_price_usd: '2', reserve_in_usd: '10', transactions: { m5: { buys: 3, sells: 7 } } },
    relationships: { base_token: { data: { id: 'solana_A' } }, quote_token: { data: { id: 'solana_B' } } } }
  const s = poolSnapshot(pool, 'B')
  assert.equal(s.side, 'quote'); assert.equal(s.priceUsd, 2); assert.equal(s.sells5m, 3); assert.equal(s.buys5m, 7)
})

test('security lines pass CoinGecko values through', () => {
  const info = JSON.parse(readFileSync(new URL(`../fixtures/info-${SKR}.json`, import.meta.url), 'utf8'))
  const s = securityLines(info)
  assert.equal(s.mintAuthority, 'yes'); assert.equal(s.freezeAuthority, 'no'); assert.ok((s.holders ?? 0) > 1000)
})

test('address check', () => {
  assert.ok(isAddress(SKR)); assert.ok(!isAddress('../../etc')); assert.ok(!isAddress('0x12'))
})
