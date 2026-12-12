import type { ReactNode } from 'react'

type Props = {
  tone?: 'neutral' | 'verified' | 'top' | 'grade' | 'closing'
  children: ReactNode
}

function Tick() {
  return (
    <svg className="chip__mark" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M2 7.5 5.5 11 12 3" fill="none" stroke="currentColor" strokeWidth="2.5" />
    </svg>
  )
}

export function Chip({ tone = 'neutral', children }: Props) {
  return (
    <span className={`chip${tone !== 'neutral' ? ` chip--${tone}` : ''}`}>
      {tone === 'verified' && <Tick />}
      {children}
    </span>
  )
}
