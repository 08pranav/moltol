export const MIN_QUINTAL = 1
export const MAX_QUINTAL = 500

export type QuantityResult =
  { ok: true; quintal: number } | { ok: false; reason: 'invalid' | 'too-little' | 'too-much' }

const DEVANAGARI_ZERO = 0x0966

/** Devanagari digits to ASCII, so "२० क्विंटल" reads like "20 क्विंटल" */
function asciiDigits(s: string): string {
  return s.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - DEVANAGARI_ZERO))
}

const QUINTAL = ['q', 'qtl', 'quintal', 'quintals', 'क्विंटल', 'कुंतल', 'क्विंटल्स']
const KG = ['kg', 'kgs', 'kilo', 'kilos', 'किलो', 'किग्रा', 'किलोग्राम']
const TON = ['ton', 'tons', 'tonne', 'tonnes', 'टन']

/**
 * Reads what a farmer might type: "20", "20 quintal", "२० क्विंटल", "12.5 q",
 * "500 kg", "2 ton". Anything else is invalid, not guessed.
 */
export function parseQuantity(text: string): QuantityResult {
  const m = asciiDigits(text.trim().toLowerCase()).match(/^(\d+(?:\.\d+)?)\s*([^\d\s.]+)?\s*\.?$/u)
  if (!m) return { ok: false, reason: 'invalid' }
  const amount = Number(m[1])
  const unit = m[2]
  let quintal: number
  if (!unit || QUINTAL.includes(unit)) quintal = amount
  else if (KG.includes(unit)) quintal = amount / 100
  else if (TON.includes(unit)) quintal = amount * 10
  else return { ok: false, reason: 'invalid' }

  quintal = Math.round(quintal * 10) / 10
  if (!Number.isFinite(quintal) || quintal <= 0) return { ok: false, reason: 'invalid' }
  if (quintal < MIN_QUINTAL) return { ok: false, reason: 'too-little' }
  if (quintal > MAX_QUINTAL) return { ok: false, reason: 'too-much' }
  return { ok: true, quintal }
}
