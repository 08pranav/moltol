import type { Lot, PayTerm } from '../engine'
import { topBid } from '../engine'
import { mulberry32 } from './prng'

/** One scripted bid. Times are engine ms after the lot opened. */
export interface ScriptedBid {
  at: number
  /** Index into the scripted buyers; moved on by one if that buyer already holds the top bid */
  buyerIndex: number
  /** How many minimum steps above the current top */
  steps: number
}

export interface ScriptInput {
  seed: number
  windowMs: number
  buyerCount: number
  extensionWindowMs: number
  /** Number of regular bids before the late flurry */
  bids?: number
}

export const DEFAULT_SEED = 20261213

/**
 * The competing buyers' timeline. Built from a seed, so the demo is identical every run.
 * Regular bids spread across the window; two late bids show the 30-second extension.
 */
export function buildScript(input: ScriptInput): ScriptedBid[] {
  const rnd = mulberry32(input.seed)
  const n = input.bids ?? 22
  const start = input.windowMs * 0.04
  const end = input.windowMs - input.extensionWindowMs - 30_000
  const span = (end - start) / (n - 1)

  const out: ScriptedBid[] = []
  let at = start
  for (let k = 0; k < n; k++) {
    if (k > 0) at = Math.min(end, at + span * (0.6 + 0.8 * rnd()))
    out.push({
      at: Math.round(at),
      buyerIndex: Math.floor(rnd() * input.buyerCount),
      steps: 1 + Math.floor(rnd() * 2),
    })
  }
  // late flurry: the first lands in the last 30 seconds and extends the window
  out.push({
    at: input.windowMs - 22_000,
    buyerIndex: Math.floor(rnd() * input.buyerCount),
    steps: 2,
  })
  out.push({
    at: input.windowMs + 20_000,
    buyerIndex: Math.floor(rnd() * input.buyerCount),
    steps: 3,
  })
  return out.sort((a, b) => a.at - b.at)
}

/** First bid of the day sits a little under the mandi price. */
export function openingBid(mandiPrice: number, minStep: number): number {
  return Math.max(minStep, Math.floor((mandiPrice * 0.88) / minStep) * minStep)
}

/** What a scripted bid is worth right now: a few steps over the top, or the opening bid. */
export function scriptedAmount(lot: Lot, bid: ScriptedBid, mandiPrice: number): number {
  const top = topBid(lot)
  return top
    ? top.amount + bid.steps * lot.rules.minStep
    : openingBid(mandiPrice, lot.rules.minStep)
}

/** What the one-tap "Bid" button offers: an opening bid, then one step over the top. */
export function bidOffer(lot: Lot, mandiPrice: number): number {
  const top = topBid(lot)
  return top ? top.amount + lot.rules.minStep : openingBid(mandiPrice, lot.rules.minStep)
}

const TERM_CYCLE: PayTerm[] = [
  { kind: 'weighin' },
  { kind: 'today' },
  { kind: 'weighin' },
  { kind: 'days', n: 7 },
  { kind: 'today' },
  { kind: 'days', n: 14 },
  { kind: 'weighin' },
  { kind: 'days', n: 30 },
]

/** Terms of a scripted bid. Fixed by position, so every run of the demo reads the same. */
export function scriptedTerms(position: number): PayTerm {
  return TERM_CYCLE[position % TERM_CYCLE.length]
}
