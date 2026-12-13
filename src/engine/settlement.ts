import type { PayTerm } from './terms'
import type { Lot } from './types'

export interface Settlement {
  /** Quintals the hub weighed. The demo takes the farmer's own figure, so nothing is invented. */
  weighedQuintal: number
  grade: string
  perQuintal: number
  total: number
  terms: PayTerm
  /** True when the money moves at the weigh-in (pays today, or at weigh-in) */
  paidAtWeighIn: boolean
  /** Days until it is due, when the term is credit */
  dueInDays: number
}

/** What the hub weigh-in and the UPI payment amount to for a sold lot. Null until the lot is sold. */
export function settlement(lot: Lot): Settlement | null {
  if (lot.outcome !== 'sold' || !lot.sale) return null
  const { terms, amount } = lot.sale
  const atWeighIn = terms.kind !== 'days'
  return {
    weighedQuintal: lot.quantityQuintal,
    grade: lot.grade.label,
    perQuintal: amount,
    total: amount * lot.quantityQuintal,
    terms,
    paidAtWeighIn: atWeighIn,
    dueInDays: terms.kind === 'days' ? terms.n : 0,
  }
}
