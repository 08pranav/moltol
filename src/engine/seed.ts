import type { Buyer, Crop, Hub } from './types'

export const DEMO_DAY = '2026-12-13'

export const DEMO_HUB: Hub = { id: 'hub-demo-1', name: 'Demo Hub N-2' }

/** Fictional buyers. Aliases only, no names and no contact details. */
export const DEMO_BUYERS: Buyer[] = [
  { id: 'buyer-101', alias: 'Buyer B-101', role: 'buyer', badges: ['verified', 'deposit-held'] },
  { id: 'buyer-102', alias: 'Buyer B-102', role: 'buyer', badges: ['verified'] },
  {
    id: 'buyer-103',
    alias: 'Agent H-103',
    role: 'hub-agent',
    badges: ['verified', 'deposit-held'],
  },
  { id: 'buyer-104', alias: 'Buyer B-104', role: 'buyer', badges: ['verified'] },
  { id: 'buyer-105', alias: 'Buyer B-105', role: 'buyer', badges: ['deposit-held'] },
  {
    id: 'buyer-106',
    alias: 'Agent H-106',
    role: 'hub-agent',
    badges: ['verified', 'deposit-held'],
  },
]

export interface MandiReference {
  date: string
  /** Always true: these figures are invented for the demo */
  demoData: true
  /** Rupees per quintal */
  pricePerQuintal: Record<Crop, number>
}

export const DEMO_MANDI: MandiReference = {
  date: DEMO_DAY,
  demoData: true,
  pricePerQuintal: { onion: 2100, tomato: 1600, potato: 1400 },
}

/** How a price compares with the day's mandi reference price. */
export function vsMandi(amount: number, crop: Crop, ref: MandiReference = DEMO_MANDI) {
  const reference = ref.pricePerQuintal[crop]
  const delta = amount - reference
  return {
    reference,
    delta,
    percent: Math.round((delta / reference) * 1000) / 10,
  }
}
