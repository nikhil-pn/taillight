import { test } from 'node:test'
import assert from 'node:assert/strict'
import { toBaseUnits } from './units.ts'

test('toBaseUnits converts whole tokens to base units', () => {
  assert.equal(toBaseUnits(1000, 6), '1000000000')
  assert.equal(toBaseUnits(0.5, 9), '500000000')
  assert.equal(toBaseUnits(1.234567891, 6), '1234568')
  assert.equal(toBaseUnits(250000, 5), '25000000000')
  assert.equal(toBaseUnits(0.0000001, 6), '0')
})
