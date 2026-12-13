import type { ReactNode } from 'react'
import { STAGES, STAGE_LABEL, isRisky, termsLabel, type Lot, type Terms } from './types'
import { rupees } from './store'
import { MANDI_PRICE } from './types'

export function Tracker({ lot }: { lot: Lot }) {
  const at = STAGES.indexOf(lot.stage)
  return (
    <ol className="md-track" aria-label="Where the lot is">
      {STAGES.map((s, i) => {
        const state = i < at ? 'done' : i === at ? 'here' : 'next'
        return (
          <li key={s} className={`md-track__step md-track__step--${state}`}>
            <span className="md-track__dot">{state === 'done' ? '✓' : i + 1}</span>
            <span className="md-track__name">{STAGE_LABEL[s]}</span>
          </li>
        )
      })}
    </ol>
  )
}

export function GradeChip({ grade }: { grade: Lot['grade'] }) {
  return grade ? (
    <span className={`md-chip md-chip--grade-${grade}`}>Grade {grade}</span>
  ) : (
    <span className="md-chip md-chip--pending">Grade pending</span>
  )
}

export function TermsChip({ terms }: { terms: Terms }) {
  const tone = isRisky(terms) ? 'risky' : terms.kind === 'days' ? 'later' : 'now'
  return (
    <span className={`md-chip md-chip--${tone}`}>
      {isRisky(terms) && '⚠ '}
      {termsLabel(terms)}
    </span>
  )
}

/** Offer against the same-day mandi reference, in rupees per q and percent. */
export function VsMandi({ crop, price }: { crop: string; price: number }) {
  const ref = MANDI_PRICE[crop]
  if (!ref) return null
  const diff = price - ref
  const pct = Math.round((diff / ref) * 100)
  const sign = diff >= 0 ? '+' : '−'
  return (
    <span className={`md-vs ${diff >= 0 ? 'md-vs--up' : 'md-vs--down'}`}>
      {sign}
      {Math.abs(pct)}% vs mandi {rupees(ref)}
    </span>
  )
}

export function Stat({
  label,
  value,
  note,
}: {
  label: string
  value: number | string
  note: string
}) {
  return (
    <div className="md-stat">
      <span className="md-stat__label">{label}</span>
      <strong className="md-stat__value">{value}</strong>
      <span className="md-stat__note">{note}</span>
    </div>
  )
}

export function Tabs<T extends string>({
  value,
  onChange,
  items,
}: {
  value: T
  onChange: (v: T) => void
  items: { id: T; label: string }[]
}) {
  return (
    <div className="md-tabs" role="tablist">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          role="tab"
          aria-selected={value === it.id}
          className="md-tabs__tab"
          onClick={() => onChange(it.id)}
        >
          {it.label}
        </button>
      ))}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="md-empty">{children}</p>
}

export function PriceBoard() {
  return (
    <section className="md-board" aria-label="Today's mandi prices">
      <header className="md-board__head">
        <h3>Today's mandi prices</h3>
        <span className="md-meta">Lasalgaon · demo data</span>
      </header>
      <ul className="md-board__list">
        {Object.entries(MANDI_PRICE).map(([crop, price]) => (
          <li key={crop}>
            <span>{crop}</span>
            <strong>{rupees(price)}/q</strong>
          </li>
        ))}
      </ul>
      <p className="md-meta">Check every bid against this before you accept.</p>
    </section>
  )
}

/** Plain-words verdict of a price against the same-day mandi reference. */
export function priceVerdict(crop: string, price: number): { below: boolean; text: string } | null {
  const ref = MANDI_PRICE[crop]
  if (!ref) return null
  const diff = price - ref
  if (diff >= 0)
    return { below: false, text: `${rupees(diff)}/q above today's mandi price of ${rupees(ref)}.` }
  return { below: true, text: `${rupees(-diff)}/q below today's mandi price of ${rupees(ref)}.` }
}
