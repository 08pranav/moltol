// @vitest-environment node
import { describe, expect, test } from 'vitest'
import {
  CROPS,
  DEMO_BUYERS,
  DEMO_HUB,
  DEMO_MANDI,
  MINUTE,
  createClock,
  createLot,
  engineTime,
  openLot,
  placeBid,
  speedFor,
  tick,
  vsMandi,
  type Lot,
} from './index'

describe('demo clock', () => {
  test('20 minutes play in 90 seconds', () => {
    const speed = speedFor(20 * MINUTE, 90_000)
    const clock = createClock(speed, 10_000)
    expect(engineTime(clock, 10_000 + 90_000)).toBeCloseTo(20 * MINUTE, 3)
  })

  test('speed 1 is real time and the engine origin can be offset', () => {
    const clock = createClock(1, 500, 1000)
    expect(engineTime(clock, 2500)).toBe(3000)
  })

  test('a speed-up window closes a lot after 90 real seconds', () => {
    const clock = createClock(speedFor(20 * MINUTE, 90_000), 0)
    const made = createLot({
      id: 'l',
      hubId: 'h',
      crop: 'onion',
      quantityQuintal: 1,
      photoId: 'p',
      grade: 'A',
      reservePrice: 100,
    }) as { lot: Lot }
    const lot = (openLot(made.lot, engineTime(clock, 0)) as { lot: Lot }).lot
    expect(tick(lot, engineTime(clock, 89_000)).status).toBe('open')
    expect(tick(lot, engineTime(clock, 90_000)).status).toBe('closed')
    expect(placeBid(lot, 'b', 500, engineTime(clock, 91_000))).toMatchObject({
      reason: 'lot-closed',
    })
  })

  test.each([0, -1, NaN, Infinity])('rejects speed %s', (s) => {
    expect(() => createClock(s, 0)).toThrow(RangeError)
  })
})

describe('seed data', () => {
  test('one hub with a demo name', () => {
    expect(DEMO_HUB.name).toMatch(/demo/i)
  })

  test('six fake buyers with unique ids and aliases, badges and no contact details', () => {
    expect(DEMO_BUYERS).toHaveLength(6)
    expect(new Set(DEMO_BUYERS.map((b) => b.id)).size).toBe(6)
    expect(new Set(DEMO_BUYERS.map((b) => b.alias)).size).toBe(6)
    for (const b of DEMO_BUYERS) {
      expect(b.contact).toBeUndefined()
      expect(b.badges.length).toBeGreaterThan(0)
    }
    expect(DEMO_BUYERS.some((b) => b.badges.includes('verified'))).toBe(true)
    expect(DEMO_BUYERS.some((b) => b.badges.includes('deposit-held'))).toBe(true)
  })

  test('mandi reference covers onion, tomato and potato and is marked demo data', () => {
    expect(CROPS).toEqual(['onion', 'tomato', 'potato'])
    expect(DEMO_MANDI.demoData).toBe(true)
    for (const c of CROPS) expect(DEMO_MANDI.pricePerQuintal[c]).toBeGreaterThan(0)
  })

  test('vsMandi reports the difference to the day price', () => {
    expect(vsMandi(2310, 'onion')).toEqual({ reference: 2100, delta: 210, percent: 10 })
    expect(vsMandi(1890, 'onion').percent).toBe(-10)
    expect(vsMandi(1600, 'tomato').delta).toBe(0)
  })
})
