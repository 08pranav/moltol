import { formatClock } from './format'

type Props = {
  remaining: number
  total?: number
  label?: string
  closedLabel?: string
}

const NOTCHES = 20

/** Time left in a bid window, drawn as one notch per minute. Urgent under one minute. */
export function Timer({
  remaining,
  total = 1200,
  label = 'Bidding closes in',
  closedLabel = 'Bidding closed',
}: Props) {
  const closed = remaining <= 0
  const urgent = !closed && remaining < 60
  const lit = Math.ceil((Math.max(0, remaining) / total) * NOTCHES)
  const cls = `timer${urgent ? ' timer--urgent' : ''}${closed ? ' timer--closed' : ''}`
  return (
    <div
      className={cls}
      role="timer"
      aria-label={closed ? closedLabel : `${label} ${formatClock(remaining)}`}
    >
      <div className="timer__row">
        <span className="timer__label">{closed ? closedLabel : label}</span>
        <span className="timer__time">{formatClock(remaining)}</span>
      </div>
      <div className="timer__notches" aria-hidden="true">
        {Array.from({ length: NOTCHES }, (_, i) => (
          <span key={i} className="timer__notch" data-off={i >= lit ? '' : undefined} />
        ))}
      </div>
    </div>
  )
}
