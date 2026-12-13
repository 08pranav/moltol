/** When the buyer pays. Anything later than a week counts as credit. */
export type PayTerm = { kind: 'today' } | { kind: 'weighin' } | { kind: 'days'; n: number }

export const DEFAULT_TERMS: PayTerm = { kind: 'weighin' }

/** What a buyer can offer. The last two are credit. */
export const TERM_OPTIONS: PayTerm[] = [
  { kind: 'today' },
  { kind: 'weighin' },
  { kind: 'days', n: 7 },
  { kind: 'days', n: 14 },
  { kind: 'days', n: 30 },
]

export const CREDIT_AFTER_DAYS = 7

export const isCredit = (t: PayTerm): boolean => t.kind === 'days' && t.n > CREDIT_AFTER_DAYS

export const termKey = (t: PayTerm): string => (t.kind === 'days' ? `days-${t.n}` : t.kind)

export function isPayTerm(x: unknown): x is PayTerm {
  if (typeof x !== 'object' || x === null) return false
  const t = x as { kind?: unknown; n?: unknown }
  if (t.kind === 'today' || t.kind === 'weighin') return true
  return t.kind === 'days' && Number.isInteger(t.n) && (t.n as number) > 0 && (t.n as number) <= 90
}
