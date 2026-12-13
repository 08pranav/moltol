import type { PayTerm } from './terms'

export const CROPS = ['onion', 'tomato', 'potato'] as const
export type Crop = (typeof CROPS)[number]

export type GradeLabel = 'A' | 'B+' | 'B' | 'C+' | 'C'

/** A label read from the photo. It is never a guarantee, and the type says so. */
export interface IndicativeGrade {
  label: GradeLabel
  indicative: true
}

export type BuyerBadge = 'verified' | 'deposit-held'

export interface Buyer {
  id: string
  /** Shown on the dashboard instead of a name, e.g. "Buyer B-101" */
  alias: string
  role: 'buyer' | 'hub-agent'
  badges: BuyerBadge[]
  /** Private. Held for the channel adapter, never copied into any view. */
  contact?: string
}

export interface Hub {
  id: string
  name: string
}

export interface Bid {
  id: string
  buyerId: string
  /** Rupees per quintal */
  amount: number
  /** Engine time in ms */
  placedAt: number
  /** When the buyer pays. Bids made before terms existed read as paid on weigh-in. */
  terms: PayTerm
}

export type LotStatus = 'intake' | 'open' | 'closed'
export type LotOutcome = 'sold' | 'expired' | 'no-bids'

export interface Rules {
  /** Smallest raise over the current top bid, rupees per quintal */
  minStep: number
  /** A bid placed with this much time left or less extends the window */
  extensionWindowMs: number
  extensionMs: number
  defaultWindowMs: number
}

export interface Sale {
  buyerId: string
  amount: number
  at: number
  terms: PayTerm
  /** Best bid from a different buyer, kept in case the top buyer falls through */
  fallback: { buyerId: string; amount: number; meetsReserve: boolean } | null
}

export interface Lot {
  id: string
  hubId: string
  crop: Crop
  quantityQuintal: number
  photoId: string
  grade: IndicativeGrade
  /** Farmer's private floor, rupees per quintal */
  reservePrice: number
  windowMs: number
  rules: Rules
  status: LotStatus
  opensAt: number | null
  closesAt: number | null
  closedAt: number | null
  outcome: LotOutcome | null
  bids: Bid[]
  extensions: number
  sale: Sale | null
}

export interface LotInput {
  id: string
  hubId: string
  crop: Crop
  quantityQuintal: number
  photoId: string
  grade: GradeLabel
  reservePrice: number
  windowMs?: number
  rules?: Partial<Rules>
}

export type Reason =
  | 'invalid-lot'
  | 'not-open'
  | 'lot-closed'
  | 'invalid-amount'
  | 'already-top-bidder'
  | 'bid-too-low'
  | 'no-bids'
  | 'no-such-bid'
  | 'invalid-terms'
  | 'reserve-not-met'

export type Ok = { ok: true; lot: Lot }
export type Fail = { ok: false; reason: Reason; lot: Lot | null }
export type Result = Ok | Fail
