export type Role = 'farmer' | 'spoke' | 'hub' | 'buyer'
export type Grade = 'A' | 'B' | 'C'
export type Terms = { kind: 'today' } | { kind: 'weighin' } | { kind: 'days'; n: number }
/** Where the produce physically is */
export type Stage = 'farm' | 'spoke' | 'hub' | 'buyer'

export interface Bid {
  id: string
  buyer: string
  price: number
  terms: Terms
  at: number
}

export interface Lot {
  id: string
  crop: string
  qtl: number
  spoke: string
  hub: string
  stage: Stage
  grade: Grade | null
  verified: boolean
  bids: Bid[]
  won: string | null
  listedAt: number
}

export interface MandiState {
  lots: Lot[]
  seq: number
}

export const STAGES: Stage[] = ['farm', 'spoke', 'hub', 'buyer']

export const STAGE_LABEL: Record<Stage, string> = {
  farm: 'Farm gate',
  spoke: 'Spoke',
  hub: 'Hub',
  buyer: 'Buyer',
}

export const DEFAULT_TERMS: Terms = { kind: 'weighin' }

export const TERM_CHOICES: Terms[] = [
  { kind: 'today' },
  { kind: 'weighin' },
  { kind: 'days', n: 3 },
  { kind: 'days', n: 7 },
  { kind: 'days', n: 14 },
  { kind: 'days', n: 30 },
]

export const termsKey = (t: Terms): string => (t.kind === 'days' ? `days-${t.n}` : t.kind)

export function termsLabel(t: Terms): string {
  if (t.kind === 'today') return 'Pays today'
  if (t.kind === 'weighin') return 'Pays at weigh-in'
  if (t.n >= 14 && t.n % 7 === 0) return `Pays in ${t.n / 7} weeks`
  return `Pays in ${t.n} days`
}

/** Anything paid later than a week is credit: shown, but flagged and never the default. */
export const isRisky = (t: Terms): boolean => t.kind === 'days' && t.n > 7

export const ROLE_LABEL: Record<Role, string> = {
  farmer: 'Farmer',
  spoke: 'Spoke staff',
  hub: 'Hub staff',
  buyer: 'Buyer',
}

export const ROLE_HINT: Record<Role, string> = {
  farmer: 'List produce, compare bids, accept one',
  spoke: 'Receive, weigh and grade produce',
  hub: 'Store lots and release them to the buyer',
  buyer: 'Browse graded lots and bid',
}

/** Same-day mandi reference, rupees per q. Demo figures. */
export const MANDI_PRICE: Record<string, number> = {
  'Red onion': 1900,
  'Summer onion': 2000,
  'Rabi onion': 1800,
}

export const SPOKES = ['Lasalgaon Spoke', 'Niphad Spoke']
export const HUBS = ['Nashik Hub', 'Pimpalgaon Hub']
