import { test } from 'node:test'
import assert from 'node:assert/strict'
import { base58, decodeTokenAccount, toBaseUnits, uiAmount } from './units.ts'

test('toBaseUnits converts whole tokens to base units', () => {
  assert.equal(toBaseUnits(1000, 6), '1000000000')
  assert.equal(toBaseUnits(0.5, 9), '500000000')
  assert.equal(toBaseUnits(1.234567891, 6), '1234568')
  assert.equal(toBaseUnits(250000, 5), '25000000000')
  assert.equal(toBaseUnits(0.0000001, 6), '0')
})

test('base58 encodes a known address', () => {
  // USDC mint
  const hex = 'c6fa7af3bedbad3a3d65f36aabc97431b1bbe4c2d2f6e0e47ca60203452f5d61'
  const bytes = Uint8Array.from(hex.match(/../g)!.map((h) => parseInt(h, 16)))
  assert.equal(base58(bytes), 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')
})

test('decodeTokenAccount reads mint, owner and a u64 amount', () => {
  const b = new Uint8Array(72)
  b[0] = 1
  b[32] = 2
  b[64] = 0x40 // 0x...0140 little-endian = 320
  b[65] = 0x01
  b[71] = 0x00
  const t = decodeTokenAccount(btoa(String.fromCharCode(...b)))!
  assert.equal(t.amount, 320n)
  assert.equal(t.mint.length > 30, true)
  assert.equal(decodeTokenAccount(btoa('short')), null)
})

test('uiAmount keeps fractions', () => {
  assert.equal(uiAmount(5840123456n, 6), 5840.123456)
  assert.equal(uiAmount(0n, 9), 0)
})
