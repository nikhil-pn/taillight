import { describe, expect, it } from 'vitest'
import { pct, qty, shortAddr, tokensForUsd, usd } from './format'

describe('format', () => {
  it('formats dollars at every scale', () => {
    expect(usd(476290.17)).toBe('$476.3K')
    expect(usd(850.861)).toBe('$850.86')
    expect(usd(0.00856060033)).toBe('$0.008561')
    expect(usd(2_500_000)).toBe('$2.50M')
    expect(usd(NaN)).toBe('$–')
  })
  it('signs percentages', () => {
    expect(pct(1.234)).toBe('+1.23%')
    expect(pct(-5.2)).toBe('−5.20%')
  })
  it('rounds token amounts for a budget', () => {
    expect(tokensForUsd(50, 0.00856)).toBe(5840)
    expect(tokensForUsd(10, 0)).toBe(0)
  })
  it('shortens addresses and quantities', () => {
    expect(shortAddr('SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3')).toBe('SKRb…ZhW3')
    expect(qty(123456.7)).toBe('123,457')
  })
})
