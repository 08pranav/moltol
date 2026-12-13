// @vitest-environment node
import { describe, expect, test } from 'vitest'
import {
  DEMO_BUYERS,
  createLot,
  dashboardView,
  farmerAccept,
  farmerView,
  openLot,
  placeBid,
  type Buyer,
  type Lot,
} from './index'

const T0 = 5_000_000

const buyers: Buyer[] = [
  ...DEMO_BUYERS,
  {
    id: 'buyer-x',
    alias: 'Buyer B-199',
    role: 'buyer',
    badges: ['verified'],
    contact: '+91 00000 00000',
  },
]

function lotWithBids(reservePrice = 2000): Lot {
  const made = createLot({
    id: 'lot-9',
    hubId: 'hub-demo-1',
    crop: 'tomato',
    quantityQuintal: 12,
    photoId: 'photo-9',
    grade: 'B',
    reservePrice,
  })
  let lot = (openLot((made as { lot: Lot }).lot, T0) as { lot: Lot }).lot
  const steps: [string, number][] = [
    ['buyer-101', 1900],
    ['buyer-x', 2050],
    ['buyer-103', 2300],
  ]
  steps.forEach(([id, amount], i) => {
    lot = (placeBid(lot, id, amount, T0 + 1000 * (i + 1)) as { lot: Lot }).lot
  })
  return lot
}

describe('farmer view', () => {
  test('shows the top bid and the top buyer badges', () => {
    const v = farmerView(lotWithBids(), buyers)
    expect(v.topBid).toBe(2300)
    expect(v.topBuyerBadges).toEqual(['verified', 'deposit-held'])
  })

  test('lists every bid, highest first, with total and terms, by alias only', () => {
    const view = farmerView(lotWithBids(), buyers)
    expect(view.bids.map((b) => b.amount)).toEqual([2300, 2050, 1900])
    expect(view.bids[0]).toMatchObject({
      isTop: true,
      total: 2300 * 12,
      terms: { kind: 'weighin' },
    })
    expect(view.bids.filter((b) => b.isTop)).toHaveLength(1)
    const json = JSON.stringify(view)
    expect(json).not.toContain('buyer-101')
    expect(json).not.toContain('buyer-x')
    expect(json).not.toContain('reserve')
  })

  test('never exposes contact details', () => {
    const lot = lotWithBids()
    const top = (placeBid(lot, 'buyer-x', 2400, T0 + 9000) as { lot: Lot }).lot
    const json = JSON.stringify(farmerView(top, buyers))
    expect(json).not.toContain('+91')
    expect(json).not.toContain('contact')
  })

  test('canAccept is true only when the top bid meets the reserve', () => {
    expect(farmerView(lotWithBids(2300), buyers).canAccept).toBe(true)
    expect(farmerView(lotWithBids(2301), buyers).canAccept).toBe(false)
  })

  test('canAccept is false with no bids and after the lot closes', () => {
    const made = createLot({
      id: 'l',
      hubId: 'h',
      crop: 'potato',
      quantityQuintal: 5,
      photoId: 'p',
      grade: 'C',
      reservePrice: 1000,
    }) as { lot: Lot }
    const open = (openLot(made.lot, T0) as { lot: Lot }).lot
    expect(farmerView(open, buyers).topBid).toBeNull()
    expect(farmerView(open, buyers).canAccept).toBe(false)
    const sold = (farmerAccept(lotWithBids(), T0 + 5000) as { lot: Lot }).lot
    expect(farmerView(sold, buyers).canAccept).toBe(false)
    expect(farmerView(sold, buyers).outcome).toBe('sold')
  })
})

describe('dashboard view', () => {
  test('lists every bid, newest first, with alias and badges', () => {
    const v = dashboardView(lotWithBids(), buyers)
    expect(v.bids.map((b) => [b.amount, b.alias])).toEqual([
      [2300, 'Agent H-103'],
      [2050, 'Buyer B-199'],
      [1900, 'Buyer B-101'],
    ])
    expect(v.bids[0].badges).toEqual(['verified', 'deposit-held'])
    expect(v.topBid).toBe(2300)
    expect(v.nextMinBid).toBe(2310)
  })

  test('never exposes contact details', () => {
    const json = JSON.stringify(dashboardView(lotWithBids(), buyers))
    expect(json).not.toContain('+91')
    expect(json).not.toContain('contact')
  })

  test('never reveals the farmer reserve', () => {
    const json = JSON.stringify(dashboardView(lotWithBids(2222), buyers))
    expect(json).not.toContain('2222')
    expect(json).not.toContain('reserve')
  })

  test('shows the grade as indicative and carries no photo or farmer data', () => {
    const v = dashboardView(lotWithBids(), buyers)
    expect(v.grade).toEqual({ label: 'B', indicative: true })
    expect(Object.keys(v)).not.toContain('photoId')
  })

  test('an unknown bidder gets a placeholder, not a crash', () => {
    const v = dashboardView(lotWithBids(), [])
    expect(v.bids[0].alias).toBe('Unknown buyer')
    expect(v.bids[0].badges).toEqual([])
  })
})
