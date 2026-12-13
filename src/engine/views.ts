import { nextMinBid, topBid } from './lot'
import type { PayTerm } from './terms'
import type { Buyer, BuyerBadge, Crop, GradeLabel, Lot, LotOutcome, LotStatus } from './types'

/** One bid as the farmer sees it: who (alias only), how much, when paid. */
export interface FarmerBid {
  bidId: string
  alias: string
  badges: BuyerBadge[]
  /** Rupees per quintal */
  amount: number
  /** Amount times the lot's quintals, in rupees */
  total: number
  terms: PayTerm
  placedAt: number
  /** True for the highest bid */
  isTop: boolean
  /** True when the bid meets the farmer's reserve, so accepting it would sell */
  canAccept: boolean
}

/** What the farmer's chat may show: every bid, highest first. Never contacts or the reserve. */
export interface FarmerView {
  lotId: string
  status: LotStatus
  outcome: LotOutcome | null
  topBid: number | null
  topBuyerBadges: BuyerBadge[]
  closesAt: number | null
  /** True when a "yes" right now would sell */
  canAccept: boolean
  bids: FarmerBid[]
}

export interface DashboardBid {
  bidId: string
  amount: number
  placedAt: number
  alias: string
  badges: BuyerBadge[]
  terms: PayTerm
}

/** What buyers see: amounts and badges, never contact details or the reserve. */
export interface DashboardView {
  lotId: string
  hubId: string
  crop: Crop
  quantityQuintal: number
  grade: { label: GradeLabel; indicative: true }
  status: LotStatus
  outcome: LotOutcome | null
  closesAt: number | null
  topBid: number | null
  nextMinBid: number
  bids: DashboardBid[]
}

const byId = (buyers: Buyer[]) => new Map(buyers.map((b) => [b.id, b]))

export function farmerView(lot: Lot, buyers: Buyer[]): FarmerView {
  const top = topBid(lot)
  const lookup = byId(buyers)
  const buyer = top ? lookup.get(top.buyerId) : undefined
  return {
    lotId: lot.id,
    status: lot.status,
    outcome: lot.outcome,
    topBid: top ? top.amount : null,
    topBuyerBadges: buyer ? [...buyer.badges] : [],
    closesAt: lot.closesAt,
    canAccept: lot.status === 'open' && top !== null && top.amount >= lot.reservePrice,
    bids: [...lot.bids].reverse().map((b, i) => {
      const buyer = lookup.get(b.buyerId)
      return {
        bidId: b.id,
        alias: buyer ? buyer.alias : 'Unknown buyer',
        badges: buyer ? [...buyer.badges] : [],
        amount: b.amount,
        total: b.amount * lot.quantityQuintal,
        terms: b.terms,
        placedAt: b.placedAt,
        isTop: i === 0,
        canAccept: lot.status === 'open' && b.amount >= lot.reservePrice,
      }
    }),
  }
}

export function dashboardView(lot: Lot, buyers: Buyer[]): DashboardView {
  const lookup = byId(buyers)
  const top = topBid(lot)
  return {
    lotId: lot.id,
    hubId: lot.hubId,
    crop: lot.crop,
    quantityQuintal: lot.quantityQuintal,
    grade: { ...lot.grade },
    status: lot.status,
    outcome: lot.outcome,
    closesAt: lot.closesAt,
    topBid: top ? top.amount : null,
    nextMinBid: nextMinBid(lot),
    bids: [...lot.bids].reverse().map((b) => {
      const buyer = lookup.get(b.buyerId)
      return {
        bidId: b.id,
        amount: b.amount,
        placedAt: b.placedAt,
        alias: buyer ? buyer.alias : 'Unknown buyer',
        badges: buyer ? [...buyer.badges] : [],
        terms: b.terms,
      }
    }),
  }
}
