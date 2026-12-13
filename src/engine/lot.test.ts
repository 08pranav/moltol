// @vitest-environment node
import { describe, expect, test } from 'vitest'
import {
  DEFAULT_RULES,
  MINUTE,
  createLot,
  farmerAccept,
  fallbackBid,
  nextMinBid,
  openLot,
  placeBid,
  tick,
  topBid,
  type Lot,
  type LotInput,
} from './index'

const input: LotInput = {
  id: 'lot-1',
  hubId: 'hub-demo-1',
  crop: 'onion',
  quantityQuintal: 20,
  photoId: 'photo-onion-1',
  grade: 'B+',
  reservePrice: 2000,
}
const T0 = 1_000_000

function openLotFor(overrides: Partial<LotInput> = {}): Lot {
  const made = createLot({ ...input, ...overrides })
  if (!made.ok) throw new Error('setup: ' + made.reason)
  const opened = openLot(made.lot, T0)
  if (!opened.ok) throw new Error('setup: ' + opened.reason)
  return opened.lot
}

function bid(lot: Lot, buyer: string, amount: number, at: number): Lot {
  const r = placeBid(lot, buyer, amount, at)
  if (!r.ok) throw new Error(`setup bid failed: ${r.reason}`)
  return r.lot
}

describe('lot creation and states', () => {
  test('a new lot starts in intake with a default 20 minute window and no bids', () => {
    const r = createLot(input)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.lot.status).toBe('intake')
    expect(r.lot.windowMs).toBe(20 * MINUTE)
    expect(r.lot.bids).toEqual([])
    expect(r.lot.outcome).toBeNull()
  })

  test('window length can be set per lot', () => {
    const r = createLot({ ...input, windowMs: 5 * MINUTE })
    expect(r.ok && r.lot.windowMs).toBe(5 * MINUTE)
  })

  test('the grade is always an indicative label', () => {
    const r = createLot(input)
    expect(r.ok && r.lot.grade).toEqual({ label: 'B+', indicative: true })
  })

  test.each([
    ['zero quantity', { quantityQuintal: 0 }],
    ['negative quantity', { quantityQuintal: -3 }],
    ['zero reserve', { reservePrice: 0 }],
    ['fractional reserve', { reservePrice: 1999.5 }],
    ['empty photo id', { photoId: '' }],
    ['unknown crop', { crop: 'wheat' as never }],
    ['zero window', { windowMs: 0 }],
  ])('rejects %s', (_name, patch) => {
    const r = createLot({ ...input, ...patch })
    expect(r).toEqual({ ok: false, reason: 'invalid-lot', lot: null })
  })

  test('openLot moves intake to open and starts the clock', () => {
    const r = openLot((createLot(input) as { lot: Lot }).lot, T0)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.lot.status).toBe('open')
    expect(r.lot.opensAt).toBe(T0)
    expect(r.lot.closesAt).toBe(T0 + 20 * MINUTE)
  })

  test('an open lot cannot be opened again', () => {
    const lot = openLotFor()
    expect(openLot(lot, T0 + 1)).toMatchObject({ ok: false, reason: 'not-open' })
  })

  test('bids on a lot still in intake are refused', () => {
    const made = createLot(input) as { lot: Lot }
    expect(placeBid(made.lot, 'buyer-101', 100, T0)).toMatchObject({
      ok: false,
      reason: 'not-open',
    })
  })
})

describe('bidding rules', () => {
  test('the first bid must meet the minimum step', () => {
    const lot = openLotFor()
    expect(placeBid(lot, 'buyer-101', 5, T0)).toMatchObject({ ok: false, reason: 'bid-too-low' })
    expect(placeBid(lot, 'buyer-101', 10, T0).ok).toBe(true)
  })

  test('a bid must beat the current top by the minimum step', () => {
    const lot = bid(openLotFor(), 'buyer-101', 2000, T0 + 1000)
    expect(nextMinBid(lot)).toBe(2000 + DEFAULT_RULES.minStep)
    expect(placeBid(lot, 'buyer-102', 2000, T0 + 2000)).toMatchObject({ reason: 'bid-too-low' })
    expect(placeBid(lot, 'buyer-102', 2009, T0 + 2000)).toMatchObject({ reason: 'bid-too-low' })
    const ok = placeBid(lot, 'buyer-102', 2010, T0 + 2000)
    expect(ok.ok).toBe(true)
    expect(ok.lot && topBid(ok.lot)?.amount).toBe(2010)
  })

  test('the minimum step is configurable per lot', () => {
    const lot = bid(openLotFor({ rules: { minStep: 25 } }), 'buyer-101', 2000, T0 + 1000)
    expect(placeBid(lot, 'buyer-102', 2024, T0 + 2000).ok).toBe(false)
    expect(placeBid(lot, 'buyer-102', 2025, T0 + 2000).ok).toBe(true)
  })

  test('the current top bidder cannot outbid themself', () => {
    const lot = bid(openLotFor(), 'buyer-101', 2000, T0 + 1000)
    expect(placeBid(lot, 'buyer-101', 2100, T0 + 2000)).toMatchObject({
      reason: 'already-top-bidder',
    })
  })

  test.each([0, -50, 2000.5, NaN])('amount %s is invalid', (amount) => {
    expect(placeBid(openLotFor(), 'buyer-101', amount, T0)).toMatchObject({
      ok: false,
      reason: 'invalid-amount',
    })
  })

  test('bids are recorded in order with the time they arrived', () => {
    let lot = bid(openLotFor(), 'buyer-101', 1900, T0 + 1000)
    lot = bid(lot, 'buyer-102', 1950, T0 + 2000)
    expect(lot.bids.map((b) => [b.buyerId, b.amount, b.placedAt])).toEqual([
      ['buyer-101', 1900, T0 + 1000],
      ['buyer-102', 1950, T0 + 2000],
    ])
  })

  test('placing a bid does not change the lot it was given', () => {
    const lot = openLotFor()
    placeBid(lot, 'buyer-101', 2000, T0 + 1)
    expect(lot.bids).toHaveLength(0)
  })

  test('a bid at or after the closing time is refused', () => {
    const lot = openLotFor()
    const closesAt = lot.closesAt as number
    expect(placeBid(lot, 'buyer-101', 2000, closesAt)).toMatchObject({
      ok: false,
      reason: 'lot-closed',
    })
  })
})

describe('window extension', () => {
  test('a bid in the last 30 seconds extends the window by 60 seconds', () => {
    const lot = openLotFor()
    const closesAt = lot.closesAt as number
    const next = bid(lot, 'buyer-101', 2000, closesAt - 20_000)
    expect(next.closesAt).toBe(closesAt + 60_000)
    expect(next.extensions).toBe(1)
  })

  test('exactly 30 seconds left still extends', () => {
    const lot = openLotFor()
    const closesAt = lot.closesAt as number
    expect(bid(lot, 'buyer-101', 2000, closesAt - 30_000).closesAt).toBe(closesAt + 60_000)
  })

  test('31 seconds left does not extend', () => {
    const lot = openLotFor()
    const closesAt = lot.closesAt as number
    const next = bid(lot, 'buyer-101', 2000, closesAt - 31_000)
    expect(next.closesAt).toBe(closesAt)
    expect(next.extensions).toBe(0)
  })

  test('each late bid extends again, measured from the new closing time', () => {
    let lot = openLotFor()
    const first = lot.closesAt as number
    lot = bid(lot, 'buyer-101', 2000, first - 10_000)
    lot = bid(lot, 'buyer-102', 2010, first + 40_000)
    expect(lot.closesAt).toBe(first + 120_000)
    expect(lot.extensions).toBe(2)
  })

  test('the extended window still accepts bids that arrive after the original end', () => {
    let lot = openLotFor()
    const first = lot.closesAt as number
    lot = bid(lot, 'buyer-101', 2000, first - 5_000)
    expect(placeBid(lot, 'buyer-102', 2010, first + 30_000).ok).toBe(true)
  })

  test('a rejected late bid does not extend the window', () => {
    const lot = bid(openLotFor(), 'buyer-101', 2000, T0 + 1000)
    const closesAt = lot.closesAt as number
    const r = placeBid(lot, 'buyer-102', 2001, closesAt - 5_000)
    expect(r.ok).toBe(false)
    expect(r.lot?.closesAt).toBe(closesAt)
  })
})

describe('closing paths', () => {
  test('a window that ends with no bids closes as no-bids', () => {
    const lot = openLotFor()
    const closed = tick(lot, lot.closesAt as number)
    expect(closed.status).toBe('closed')
    expect(closed.outcome).toBe('no-bids')
    expect(closed.sale).toBeNull()
  })

  test('tick before the closing time changes nothing', () => {
    const lot = openLotFor()
    expect(tick(lot, (lot.closesAt as number) - 1)).toBe(lot)
  })

  test('a window that ends with bids but no yes closes as expired', () => {
    const lot = bid(openLotFor(), 'buyer-101', 2500, T0 + 1000)
    const closed = tick(lot, lot.closesAt as number)
    expect(closed.outcome).toBe('expired')
    expect(closed.sale).toBeNull()
  })

  test('a window that ends with bids all under the reserve closes as expired', () => {
    const lot = bid(openLotFor({ reservePrice: 3000 }), 'buyer-101', 2500, T0 + 1000)
    expect(tick(lot, lot.closesAt as number).outcome).toBe('expired')
  })

  test('yes at or above the reserve sells to the top bid', () => {
    let lot = bid(openLotFor(), 'buyer-101', 2000, T0 + 1000)
    lot = bid(lot, 'buyer-102', 2100, T0 + 2000)
    const r = farmerAccept(lot, T0 + 3000)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.lot.status).toBe('closed')
    expect(r.lot.outcome).toBe('sold')
    expect(r.lot.closedAt).toBe(T0 + 3000)
    expect(r.lot.sale).toMatchObject({ buyerId: 'buyer-102', amount: 2100, at: T0 + 3000 })
  })

  test('a top bid exactly equal to the reserve sells', () => {
    const lot = bid(openLotFor({ reservePrice: 2000 }), 'buyer-101', 2000, T0 + 1000)
    expect(farmerAccept(lot, T0 + 2000).ok).toBe(true)
  })

  test('yes under the reserve is refused and the lot stays open', () => {
    const lot = bid(openLotFor({ reservePrice: 3000 }), 'buyer-101', 2500, T0 + 1000)
    const r = farmerAccept(lot, T0 + 2000)
    expect(r).toMatchObject({ ok: false, reason: 'reserve-not-met' })
    expect(r.lot?.status).toBe('open')
    expect(r.lot?.sale).toBeNull()
  })

  test('after a refused yes, a bid that reaches the reserve can be accepted', () => {
    let lot = bid(openLotFor({ reservePrice: 3000 }), 'buyer-101', 2500, T0 + 1000)
    lot = farmerAccept(lot, T0 + 2000).lot as Lot
    lot = bid(lot, 'buyer-102', 3000, T0 + 3000)
    expect(farmerAccept(lot, T0 + 4000)).toMatchObject({ ok: true })
  })

  test('yes with no bids is refused', () => {
    expect(farmerAccept(openLotFor(), T0 + 1000)).toMatchObject({
      ok: false,
      reason: 'no-bids',
    })
  })

  test('yes after the window has ended is refused and the lot is closed', () => {
    const lot = bid(openLotFor(), 'buyer-101', 2500, T0 + 1000)
    const r = farmerAccept(lot, lot.closesAt as number)
    expect(r).toMatchObject({ ok: false, reason: 'lot-closed' })
    expect(r.lot?.outcome).toBe('expired')
  })

  test('yes on a lot that is already sold is refused', () => {
    const lot = bid(openLotFor(), 'buyer-101', 2500, T0 + 1000)
    const sold = farmerAccept(lot, T0 + 2000).lot as Lot
    expect(farmerAccept(sold, T0 + 3000)).toMatchObject({ ok: false, reason: 'lot-closed' })
  })

  test('no bids are accepted once the lot is sold', () => {
    const lot = bid(openLotFor(), 'buyer-101', 2500, T0 + 1000)
    const sold = farmerAccept(lot, T0 + 2000).lot as Lot
    expect(placeBid(sold, 'buyer-102', 9000, T0 + 3000)).toMatchObject({
      ok: false,
      reason: 'lot-closed',
    })
  })

  test('yes on a lot still in intake is refused', () => {
    const made = createLot(input) as { lot: Lot }
    expect(farmerAccept(made.lot, T0)).toMatchObject({ ok: false, reason: 'not-open' })
  })
})

describe('fallback bidder', () => {
  test('the second-highest bidder is kept when the lot sells', () => {
    let lot = openLotFor()
    lot = bid(lot, 'buyer-101', 2000, T0 + 1000)
    lot = bid(lot, 'buyer-102', 2100, T0 + 2000)
    lot = bid(lot, 'buyer-103', 2200, T0 + 3000)
    const sale = (farmerAccept(lot, T0 + 4000).lot as Lot).sale
    expect(sale?.buyerId).toBe('buyer-103')
    expect(sale?.fallback).toEqual({ buyerId: 'buyer-102', amount: 2100, meetsReserve: true })
  })

  test('a buyer who bid against themself earlier is not their own fallback', () => {
    let lot = openLotFor()
    lot = bid(lot, 'buyer-101', 2000, T0 + 1000)
    lot = bid(lot, 'buyer-102', 2100, T0 + 2000)
    lot = bid(lot, 'buyer-101', 2200, T0 + 3000)
    expect(fallbackBid(lot)).toMatchObject({ buyerId: 'buyer-102', amount: 2100 })
  })

  test('a lone bidder has no fallback', () => {
    const lot = bid(openLotFor(), 'buyer-101', 2000, T0 + 1000)
    expect((farmerAccept(lot, T0 + 2000).lot as Lot).sale?.fallback).toBeNull()
  })

  test('a fallback under the reserve is flagged', () => {
    let lot = openLotFor({ reservePrice: 2100 })
    lot = bid(lot, 'buyer-101', 2000, T0 + 1000)
    lot = bid(lot, 'buyer-102', 2150, T0 + 2000)
    const fb = (farmerAccept(lot, T0 + 3000).lot as Lot).sale?.fallback
    expect(fb).toEqual({ buyerId: 'buyer-101', amount: 2000, meetsReserve: false })
  })

  test('there is no fallback with no bids', () => {
    expect(fallbackBid(openLotFor())).toBeNull()
  })
})
