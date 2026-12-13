import { nextMinBid, topBid } from './lot'
import type { Buyer, BuyerBadge, Crop, GradeLabel, Lot, LotOutcome, LotStatus } from './types'

/** What the farmer's chat may show: the top bid and nothing about the rest. */
export interface FarmerView {
  lotId: string
  status: LotStatus
  outcome: LotOutcome | null
  topBid: number | null
  topBuyerBadges: BuyerBadge[]
  closesAt: number | null
  /** True when a "yes" right now would sell */
  canAccept: boolean
}

export interface DashboardBid {
  bidId: string
  amount: number
  placedAt: number
  alias: string
  badges: BuyerBadge[]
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
  const buyer = top ? byId(buyers).get(top.buyerId) : undefined
  return {
    lotId: lot.id,
    status: lot.status,
    outcome: lot.outcome,
    topBid: top ? top.amount : null,
    topBuyerBadges: buyer ? [...buyer.badges] : [],
    closesAt: lot.closesAt,
    canAccept: lot.status === 'open' && top !== null && top.amount >= lot.reservePrice,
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
      }
    }),
  }
}
