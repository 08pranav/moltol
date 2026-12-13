import { DEFAULT_RULES } from './rules'
import { CROPS } from './types'
import { DEFAULT_TERMS, isPayTerm, type PayTerm } from './terms'
import type { Bid, Lot, LotInput, Result, Sale } from './types'

const isPositiveInt = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0

/** Creates a lot in intake. Nothing is visible to buyers until openLot. */
export function createLot(input: LotInput): Result {
  const rules = { ...DEFAULT_RULES, ...input.rules }
  const windowMs = input.windowMs ?? rules.defaultWindowMs
  const valid =
    input.id !== '' &&
    input.photoId !== '' &&
    CROPS.includes(input.crop) &&
    input.quantityQuintal > 0 &&
    Number.isFinite(input.quantityQuintal) &&
    isPositiveInt(input.reservePrice) &&
    isPositiveInt(rules.minStep) &&
    windowMs > 0
  if (!valid) return { ok: false, reason: 'invalid-lot', lot: null }

  const lot: Lot = {
    id: input.id,
    hubId: input.hubId,
    crop: input.crop,
    quantityQuintal: input.quantityQuintal,
    photoId: input.photoId,
    grade: { label: input.grade, indicative: true },
    reservePrice: input.reservePrice,
    windowMs,
    rules,
    status: 'intake',
    opensAt: null,
    closesAt: null,
    closedAt: null,
    outcome: null,
    bids: [],
    extensions: 0,
    sale: null,
  }
  return { ok: true, lot }
}

/** intake -> open. The bid window starts now. */
export function openLot(lot: Lot, now: number): Result {
  if (lot.status !== 'intake') return { ok: false, reason: 'not-open', lot }
  return {
    ok: true,
    lot: { ...lot, status: 'open', opensAt: now, closesAt: now + lot.windowMs },
  }
}

export function topBid(lot: Lot): Bid | null {
  return lot.bids.length ? lot.bids[lot.bids.length - 1] : null
}

/** Lowest amount that would currently be accepted. */
export function nextMinBid(lot: Lot): number {
  const top = topBid(lot)
  return top ? top.amount + lot.rules.minStep : lot.rules.minStep
}

/** Best bid from someone other than the chosen bidder. Bids only ever rise, so scan back. */
export function fallbackBid(lot: Lot, chosen: Bid | null = topBid(lot)): Bid | null {
  if (!chosen) return null
  for (let i = lot.bids.length - 1; i >= 0; i--) {
    if (lot.bids[i].buyerId !== chosen.buyerId) return lot.bids[i]
  }
  return null
}

/** Closes the lot if its window has run out. A window that ends with no farmer "yes" expires. */
export function tick(lot: Lot, now: number): Lot {
  if (lot.status !== 'open' || lot.closesAt === null || now < lot.closesAt) return lot
  return {
    ...lot,
    status: 'closed',
    closedAt: lot.closesAt,
    outcome: lot.bids.length ? 'expired' : 'no-bids',
  }
}

export function placeBid(
  lot: Lot,
  buyerId: string,
  amount: number,
  now: number,
  terms: PayTerm = DEFAULT_TERMS,
): Result {
  const current = tick(lot, now)
  if (current.status === 'intake') return { ok: false, reason: 'not-open', lot: current }
  if (current.status === 'closed') return { ok: false, reason: 'lot-closed', lot: current }
  if (!isPositiveInt(amount)) return { ok: false, reason: 'invalid-amount', lot: current }
  if (!isPayTerm(terms)) return { ok: false, reason: 'invalid-terms', lot: current }

  const top = topBid(current)
  if (top && top.buyerId === buyerId) {
    return { ok: false, reason: 'already-top-bidder', lot: current }
  }
  if (amount < nextMinBid(current)) return { ok: false, reason: 'bid-too-low', lot: current }

  const bid: Bid = {
    id: `${current.id}-b${current.bids.length + 1}`,
    buyerId,
    amount,
    placedAt: now,
    terms,
  }
  const late = (current.closesAt as number) - now <= current.rules.extensionWindowMs
  return {
    ok: true,
    lot: {
      ...current,
      bids: [...current.bids, bid],
      closesAt: late ? (current.closesAt as number) + current.rules.extensionMs : current.closesAt,
      extensions: late ? current.extensions + 1 : current.extensions,
    },
  }
}

/** The farmer said yes. Sells to the chosen bid (the top one by default) only if it meets the reserve. */
export function farmerAccept(lot: Lot, now: number, bidId?: string): Result {
  const current = tick(lot, now)
  if (current.status === 'intake') return { ok: false, reason: 'not-open', lot: current }
  if (current.status === 'closed') return { ok: false, reason: 'lot-closed', lot: current }

  if (!current.bids.length) return { ok: false, reason: 'no-bids', lot: current }
  const top = bidId === undefined ? topBid(current) : current.bids.find((b) => b.id === bidId)
  if (!top) return { ok: false, reason: 'no-such-bid', lot: current }
  if (top.amount < current.reservePrice) {
    return { ok: false, reason: 'reserve-not-met', lot: current }
  }

  const fb = fallbackBid(current, top)
  const sale: Sale = {
    buyerId: top.buyerId,
    amount: top.amount,
    at: now,
    terms: top.terms,
    fallback: fb
      ? {
          buyerId: fb.buyerId,
          amount: fb.amount,
          meetsReserve: fb.amount >= current.reservePrice,
        }
      : null,
  }
  return {
    ok: true,
    lot: { ...current, status: 'closed', closedAt: now, outcome: 'sold', sale },
  }
}
