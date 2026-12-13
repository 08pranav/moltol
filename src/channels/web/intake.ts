import { DEMO_HUB, DEMO_MANDI, type Crop, type GradeLabel } from '../../engine'
import type { MessageKey } from '../../i18n'

/** Preset photos carry a preset indicative grade. It is a label, never a promise. */
export const PRESET_GRADE: Record<Crop, GradeLabel> = {
  onion: 'B+',
  tomato: 'B',
  potato: 'B+',
}

export const PHOTO_CHOICES: Crop[] = ['onion', 'tomato', 'potato']

/** Demo default: 90% of the day's mandi reference, rounded to the nearest 10 rupees. */
export function defaultReserve(crop: Crop): number {
  return Math.round((DEMO_MANDI.pricePerQuintal[crop] * 0.9) / 10) * 10
}

export const HUB_ID = DEMO_HUB.id

export const cropAltKey = (crop: Crop): MessageKey => `crop.alt.${crop}`
