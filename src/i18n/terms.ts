import type { PayTerm } from '../engine'
import { t, type Lang } from './strings'

/** A payment term in plain words. A whole number of weeks reads as weeks from two weeks up. */
export function termText(lang: Lang, term: PayTerm): string {
  if (term.kind === 'today') return t(lang, 'term.today')
  if (term.kind === 'weighin') return t(lang, 'term.weighin')
  if (term.n >= 14 && term.n % 7 === 0) return t(lang, 'term.weeks', { n: term.n / 7 })
  return t(lang, 'term.days', { n: term.n })
}
