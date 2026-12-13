import { describe, expect, test } from 'vitest'
import { createLot, openLot, placeBid, farmerAccept, settlement } from './index'

function sold(terms: Parameters<typeof placeBid>[4]) {
  const made = createLot({
    id: 'L1',
    hubId: 'h',
    crop: 'onion',
    quantityQuintal: 12,
    photoId: 'p',
    grade: 'B',
    reservePrice: 1500,
  })
  if (!made.ok) throw new Error('lot')
  const o = openLot(made.lot, 0)
  if (!o.ok) throw new Error('open')
  const b = placeBid(o.lot, 'b1', 2100, 1000, terms)
  if (!b.ok) throw new Error('bid')
  const a = farmerAccept(b.lot, 2000)
  if (!a.ok) throw new Error('accept')
  return a.lot
}

describe('settlement', () => {
  test('is null until the lot is sold', () => {
    const made = createLot({
      id: 'L1',
      hubId: 'h',
      crop: 'onion',
      quantityQuintal: 12,
      photoId: 'p',
      grade: 'B',
      reservePrice: 1500,
    })
    if (!made.ok) throw new Error('lot')
    expect(settlement(made.lot)).toBeNull()
  })
  test('total is price times quintals and is paid at the weigh-in', () => {
    const s = settlement(sold({ kind: 'weighin' }))
    expect(s?.total).toBe(25200)
    expect(s?.paidAtWeighIn).toBe(true)
  })
  test('credit is due later, not at the weigh-in', () => {
    const s = settlement(sold({ kind: 'days', n: 15 }))
    expect(s?.paidAtWeighIn).toBe(false)
    expect(s?.dueInDays).toBe(15)
  })
})
