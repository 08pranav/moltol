import { expect, test } from 'vitest'
import { openForBids, reduce, seed, sortedBids, topBid, wonBid } from './store'

const NOW = 1_800_000_000_000
const lot = (s: ReturnType<typeof seed>, id: string) => s.lots.find((l) => l.id === id)!

test('a lot moves farm gate, spoke, hub, buyer in order', () => {
  let s = reduce(seed(NOW), {
    type: 'list',
    crop: 'Red onion',
    qtl: 60,
    spoke: 'Lasalgaon Spoke',
    hub: 'Pimpalgaon Hub',
    at: NOW,
  })
  const id = s.lots[0].id
  expect(lot(s, id).stage).toBe('farm')
  expect(openForBids(lot(s, id))).toBe(false)

  s = reduce(s, { type: 'grade', lotId: id, qtl: 58, grade: 'B' })
  expect(lot(s, id)).toMatchObject({ stage: 'spoke', grade: 'B', qtl: 58 })
  expect(openForBids(lot(s, id))).toBe(true)

  s = reduce(s, { type: 'store', lotId: id })
  expect(lot(s, id).stage).toBe('hub')

  s = reduce(s, {
    type: 'bid',
    lotId: id,
    buyer: 'Surat Mandi Co',
    price: 1950,
    terms: 'today',
    at: NOW,
  })
  const bidId = lot(s, id).bids[0].id
  s = reduce(s, { type: 'accept', lotId: id, bidId })
  s = reduce(s, { type: 'release', lotId: id })
  expect(lot(s, id).stage).toBe('buyer')
  expect(wonBid(lot(s, id))?.buyer).toBe('Surat Mandi Co')
})

test('bids are refused before grading and after acceptance', () => {
  let s = seed(NOW)
  s = reduce(s, { type: 'bid', lotId: 'L2', buyer: 'X', price: 2000, terms: 'today', at: NOW })
  expect(lot(s, 'L2').bids).toHaveLength(0)

  const top = topBid(lot(s, 'L1'))!
  s = reduce(s, { type: 'accept', lotId: 'L1', bidId: top.id })
  s = reduce(s, { type: 'bid', lotId: 'L1', buyer: 'X', price: 2100, terms: 'today', at: NOW })
  expect(lot(s, 'L1').bids.some((b) => b.buyer === 'X')).toBe(false)
})

test('a buyer has one live bid per lot and the list is sorted high to low', () => {
  let s = seed(NOW)
  s = reduce(s, {
    type: 'bid',
    lotId: 'L1',
    buyer: 'Vashi Agro Traders',
    price: 2050,
    terms: 'week',
    at: NOW,
  })
  const bids = sortedBids(lot(s, 'L1'))
  expect(bids.filter((b) => b.buyer === 'Vashi Agro Traders')).toHaveLength(1)
  expect(bids[0]).toMatchObject({ buyer: 'Vashi Agro Traders', price: 2050 })
})

test('a lot cannot be released before it is sold or skip the hub', () => {
  let s = seed(NOW)
  s = reduce(s, { type: 'release', lotId: 'L3' })
  expect(lot(s, 'L3').stage).toBe('hub')
  s = reduce(s, { type: 'store', lotId: 'L2' })
  expect(lot(s, 'L2').stage).toBe('farm')
})
