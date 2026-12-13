import { HUBS, SPOKES, type Bid, type Grade, type Lot, type MandiState, type Terms } from './types'

const MIN = 60_000

export function topBid(lot: Lot): Bid | null {
  return lot.bids.reduce<Bid | null>((a, b) => (!a || b.price > a.price ? b : a), null)
}

export function sortedBids(lot: Lot): Bid[] {
  return [...lot.bids].sort((a, b) => b.price - a.price || b.at - a.at)
}

export function openForBids(lot: Lot): boolean {
  return lot.grade !== null && lot.won === null
}

export function seed(now: number): MandiState {
  const bid = (id: string, buyer: string, price: number, terms: Terms, ago: number): Bid => ({
    id,
    buyer,
    price,
    terms,
    at: now - ago * MIN,
  })
  const lots: Lot[] = [
    {
      id: 'L1',
      crop: 'Red onion',
      qtl: 120,
      spoke: SPOKES[0],
      hub: HUBS[0],
      stage: 'spoke',
      grade: 'A',
      verified: false,
      bids: [
        bid('B1', 'Vashi Agro Traders', 1980, { kind: 'today' }, 12),
        bid('B2', 'Surat Mandi Co', 1940, { kind: 'days', n: 7 }, 28),
        bid('B3', 'Indore Fresh Mart', 1900, { kind: 'days', n: 30 }, 41),
      ],
      won: null,
      listedAt: now - 180 * MIN,
    },
    {
      id: 'L2',
      crop: 'Summer onion',
      qtl: 80,
      spoke: SPOKES[0],
      hub: HUBS[1],
      stage: 'farm',
      grade: null,
      verified: false,
      bids: [],
      won: null,
      listedAt: now - 50 * MIN,
    },
    {
      id: 'L3',
      crop: 'Rabi onion',
      qtl: 200,
      spoke: SPOKES[0],
      hub: HUBS[0],
      stage: 'hub',
      grade: 'B',
      verified: true,
      bids: [
        bid('B4', 'Vashi Agro Traders', 1860, { kind: 'weighin' }, 90),
        bid('B5', 'Surat Mandi Co', 1820, { kind: 'days', n: 14 }, 120),
      ],
      won: null,
      listedAt: now - 1440 * MIN,
    },
  ]
  return { lots, seq: 10 }
}

export type Action =
  | { type: 'list'; crop: string; qtl: number; spoke: string; hub: string; at: number }
  | { type: 'grade'; lotId: string; qtl: number; grade: Grade }
  | { type: 'store'; lotId: string }
  | { type: 'bid'; lotId: string; buyer: string; price: number; terms: Terms; at: number }
  | { type: 'accept'; lotId: string; bidId: string }
  | { type: 'release'; lotId: string }
  | { type: 'reset'; now: number }

function patch(state: MandiState, id: string, fn: (l: Lot) => Lot): MandiState {
  return { ...state, lots: state.lots.map((l) => (l.id === id ? fn(l) : l)) }
}

export function reduce(state: MandiState, a: Action): MandiState {
  switch (a.type) {
    case 'reset':
      return seed(a.now)
    case 'list': {
      if (!(a.qtl > 0)) return state
      const seq = state.seq + 1
      const lot: Lot = {
        id: `L${seq}`,
        crop: a.crop,
        qtl: Math.round(a.qtl),
        spoke: a.spoke,
        hub: a.hub,
        stage: 'farm',
        grade: null,
        verified: false,
        bids: [],
        won: null,
        listedAt: a.at,
      }
      return { lots: [lot, ...state.lots], seq }
    }
    case 'grade':
      return patch(state, a.lotId, (l) =>
        l.stage === 'farm' && a.qtl > 0
          ? { ...l, qtl: Math.round(a.qtl), grade: a.grade, stage: 'spoke' }
          : l,
      )
    case 'store':
      return patch(state, a.lotId, (l) =>
        l.stage === 'spoke' ? { ...l, stage: 'hub', verified: true } : l,
      )
    case 'bid': {
      const seq = state.seq + 1
      const next = patch(state, a.lotId, (l) => {
        if (!openForBids(l) || !(a.price > 0)) return l
        const mine = l.bids.filter((b) => b.buyer !== a.buyer)
        const bid: Bid = { id: `B${seq}`, buyer: a.buyer, price: a.price, terms: a.terms, at: a.at }
        return { ...l, bids: [...mine, bid] }
      })
      return { ...next, seq }
    }
    case 'accept':
      return patch(state, a.lotId, (l) =>
        l.won === null && l.bids.some((b) => b.id === a.bidId) ? { ...l, won: a.bidId } : l,
      )
    case 'release':
      return patch(state, a.lotId, (l) =>
        l.won !== null && l.stage === 'hub' ? { ...l, stage: 'buyer' } : l,
      )
  }
}

export function wonBid(lot: Lot): Bid | null {
  return lot.bids.find((b) => b.id === lot.won) ?? null
}

export function ago(at: number, now: number): string {
  const m = Math.max(0, Math.round((now - at) / MIN))
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`
}

export const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`
