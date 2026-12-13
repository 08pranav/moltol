import type { Rules } from './types'

export const MINUTE = 60_000

export const DEFAULT_RULES: Rules = {
  minStep: 10,
  extensionWindowMs: 30_000,
  extensionMs: 60_000,
  defaultWindowMs: 20 * MINUTE,
}
