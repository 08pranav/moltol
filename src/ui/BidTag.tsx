import type { ReactNode } from 'react'

type Props = {
  lotId: string
  meta: string
  top?: boolean
  children: ReactNode
}

/** Luggage-tag card for a lot or a bid. The stencil ID is the lot mark. */
export function BidTag({ lotId, meta, top, children }: Props) {
  return (
    <article className={`tag${top ? ' tag--top' : ''}`}>
      <div className="tag__id">{lotId}</div>
      <div className="tag__meta">{meta}</div>
      {children}
    </article>
  )
}
