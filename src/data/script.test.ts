// @vitest-environment node
import { describe, expect, test } from 'vitest'
import {
  DEFAULT_RULES,
  DEMO_BUYERS,
  DEMO_MANDI,
  createLot,
  openLot,
  placeBid,
  topBid,
  type Lot,
} from '../engine'
import { mulberry32 } from './prng'
import { DEFAULT_SEED, buildScript, openingBid, scriptedAmount, type ScriptedBid } from './script'

const input = {
  seed: DEFAULT_SEED,
  windowMs: 20 * 60_000,
  buyerCount: DEMO_BUYERS.length,
  extensionWindowMs: DEFAULT_RULES.extensionWindowMs,
}

describe('prng', () => {
  test('same seed gives the same sequence', () => {
    const a = mulberry32(7)
    const b = mulberry32(7)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })
  test('different seeds differ and values stay in [0, 1)', () => {
    const a = mulberry32(1)
    const b = mulberry32(2)
    expect(a()).not.toBe(b())
    const r = mulberry32(99)
    for (let i = 0; i < 1000; i++) {
      const v = r()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })
})

describe('script', () => {
  test('is identical for the same seed', () => {
    expect(buildScript(input)).toEqual(buildScript(input))
  })

  test('changes with the seed', () => {
    expect(buildScript({ ...input, seed: 1 })).not.toEqual(buildScript({ ...input, seed: 2 }))
  })

  test('is sorted, inside the window plus the late bid, and references real buyers', () => {
    const s = buildScript(input)
    expect(s.length).toBe(24)
    for (let i = 1; i < s.length; i++) expect(s[i].at).toBeGreaterThanOrEqual(s[i - 1].at)
    for (const b of s) {
      expect(b.at).toBeGreaterThan(0)
      expect(b.buyerIndex).toBeGreaterThanOrEqual(0)
      expect(b.buyerIndex).toBeLessThan(DEMO_BUYERS.length)
      expect([1, 2, 3]).toContain(b.steps)
    }
  })

  test('has a bid in the last 30 seconds and one after the original close', () => {
    const s = buildScript(input)
    expect(s.some((b) => b.at >= input.windowMs - 30_000 && b.at < input.windowMs)).toBe(true)
    expect(s.some((b) => b.at > input.windowMs)).toBe(true)
  })

  test('opening bid sits a little under the mandi price, on a step', () => {
    expect(openingBid(2100, 10)).toBe(1840)
    expect(openingBid(1600, 10)).toBe(1400)
    expect(openingBid(5, 10)).toBe(10)
  })
})

/** Plays the whole script against a lot, as the session does. */
function playAll(script: ScriptedBid[]): Lot {
  const made = createLot({
    id: 'lot-1',
    hubId: 'hub',
    crop: 'onion',
    quantityQuintal: 20,
    photoId: 'p',
    grade: 'B+',
    reservePrice: 1890,
  }) as { lot: Lot }
  let lot = (openLot(made.lot, 0) as { lot: Lot }).lot
  for (const sb of script) {
    const top = topBid(lot)
    let idx = sb.buyerIndex
    if (top && DEMO_BUYERS[idx].id === top.buyerId) idx = (idx + 1) % DEMO_BUYERS.length
    const r = placeBid(
      lot,
      DEMO_BUYERS[idx].id,
      scriptedAmount(lot, sb, DEMO_MANDI.pricePerQuintal.onion),
      sb.at,
    )
    if (r.ok) lot = r.lot
  }
  return lot
}

describe('script played against the engine', () => {
  test('every scripted bid is accepted', () => {
    expect(playAll(buildScript(input)).bids).toHaveLength(24)
  })

  test('two runs give exactly the same bids', () => {
    const a = playAll(buildScript(input))
    const b = playAll(buildScript(input))
    expect(a.bids).toEqual(b.bids)
  })

  test('the price climbs past the farmer reserve and ends near the mandi price', () => {
    const lot = playAll(buildScript(input))
    const amounts = lot.bids.map((b) => b.amount)
    for (let i = 1; i < amounts.length; i++) expect(amounts[i]).toBeGreaterThan(amounts[i - 1])
    expect(amounts[0]).toBe(1840)
    expect(amounts.some((a) => a >= lot.reservePrice)).toBe(true)
    const final = amounts[amounts.length - 1]
    expect(final).toBeGreaterThan(2000)
    expect(final).toBeLessThan(2400)
  })

  test('the late bid extends the window once', () => {
    expect(playAll(buildScript(input)).extensions).toBe(1)
  })

  test('nobody outbids themself', () => {
    const lot = playAll(buildScript(input))
    for (let i = 1; i < lot.bids.length; i++) {
      expect(lot.bids[i].buyerId).not.toBe(lot.bids[i - 1].buyerId)
    }
  })
})
