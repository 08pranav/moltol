// @vitest-environment node
import { describe, expect, test } from 'vitest'
import {
  DEFAULT_TERMS,
  createLot,
  farmerAccept,
  isCredit,
  isPayTerm,
  openLot,
  placeBid,
  type Lot,
} from './index'

const T0 = 1_000_000

function open(reservePrice = 2000): Lot {
  const made = createLot({
    id: 'l1',
    hubId: 'h',
    crop: 'onion',
    quantityQuintal: 10,
    photoId: 'p',
    grade: 'B',
    reservePrice,
  })
  return (openLot((made as { lot: Lot }).lot, T0) as { lot: Lot }).lot
}

function withBids(): Lot {
  let lot = open()
  lot = (placeBid(lot, 'a', 2100, T0 + 1, { kind: 'today' }) as { lot: Lot }).lot
  lot = (placeBid(lot, 'b', 2150, T0 + 2, { kind: 'days', n: 30 }) as { lot: Lot }).lot
  lot = (placeBid(lot, 'c', 2200, T0 + 3) as { lot: Lot }).lot
  return lot
}

describe('payment terms', () => {
  test('a bid without terms is paid on weigh-in', () => {
    expect(withBids().bids[2].terms).toEqual(DEFAULT_TERMS)
    expect(DEFAULT_TERMS.kind).toBe('weighin')
  })

  test('anything later than a week is credit, never the default', () => {
    expect(isCredit({ kind: 'today' })).toBe(false)
    expect(isCredit({ kind: 'weighin' })).toBe(false)
    expect(isCredit({ kind: 'days', n: 7 })).toBe(false)
    expect(isCredit({ kind: 'days', n: 14 })).toBe(true)
    expect(isCredit(DEFAULT_TERMS)).toBe(false)
  })

  test('refuses terms that make no sense', () => {
    for (const bad of [{ kind: 'days', n: 0 }, { kind: 'days', n: 400 }, { kind: 'cash' }, null]) {
      const r = placeBid(open(), 'a', 2100, T0 + 1, bad as never)
      expect(r.ok).toBe(false)
      expect(!r.ok && r.reason).toBe('invalid-terms')
    }
    expect(isPayTerm({ kind: 'days', n: 14 })).toBe(true)
  })
})

describe('accepting a chosen bid', () => {
  test('sells to the bid picked, with its terms, and keeps the best other as fallback', () => {
    const lot = withBids()
    const picked = lot.bids[0]
    const r = farmerAccept(lot, T0 + 10, picked.id)
    expect(r.ok).toBe(true)
    const sale = r.lot!.sale!
    expect(sale).toMatchObject({ buyerId: 'a', amount: 2100, terms: { kind: 'today' } })
    expect(sale.fallback).toMatchObject({ buyerId: 'c', amount: 2200 })
  })

  test('without a bid id it still sells to the top bid', () => {
    const r = farmerAccept(withBids(), T0 + 10)
    expect(r.lot!.sale).toMatchObject({ buyerId: 'c', amount: 2200, terms: { kind: 'weighin' } })
  })

  test('the reserve still applies to the chosen bid', () => {
    let lot = open(2150)
    lot = (placeBid(lot, 'a', 2100, T0 + 1) as { lot: Lot }).lot
    lot = (placeBid(lot, 'b', 2200, T0 + 2) as { lot: Lot }).lot
    const r = farmerAccept(lot, T0 + 3, lot.bids[0].id)
    expect(!r.ok && r.reason).toBe('reserve-not-met')
  })

  test('an unknown bid id sells nothing', () => {
    const r = farmerAccept(withBids(), T0 + 10, 'nope')
    expect(!r.ok && r.reason).toBe('no-such-bid')
  })
})
