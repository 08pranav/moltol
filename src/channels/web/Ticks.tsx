import { t, type Lang } from '../../i18n'

export type TickStatus = 'sent' | 'delivered' | 'read'

/** One tick sent, two delivered, two blue read. The label carries the meaning for screen readers. */
export function Ticks({ status, lang }: { status: TickStatus; lang: Lang }) {
  const double = status !== 'sent'
  return (
    <span className={`ticks ticks--${status}`}>
      <svg viewBox="0 0 18 12" aria-hidden="true" focusable="false">
        <path d="M1 6.5 4.5 10 11 2" fill="none" stroke="currentColor" strokeWidth="1.8" />
        {double && (
          <path d="M7 9.2 8 10 14.5 2" fill="none" stroke="currentColor" strokeWidth="1.8" />
        )}
      </svg>
      <span className="wa-sr">{t(lang, `tick.${status}`)}</span>
    </span>
  )
}
