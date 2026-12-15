import { describe, expect, it } from 'vitest'
import { toBaseUnits } from './units'

describe('toBaseUnits (phone copy used for the Jupiter sell)', () => {
  it('converts whole tokens to base units without float drift', () => {
    expect(toBaseUnits(5840, 6)).toBe('5840000000')
    expect(toBaseUnits(0.1, 9)).toBe('100000000')
    expect(toBaseUnits(363373, 6)).toBe('363373000000')
  })
  it('refuses zero and negative sizes', () => {
    expect(() => toBaseUnits(0, 6)).toThrow()
    expect(() => toBaseUnits(-1, 6)).toThrow()
  })
})
