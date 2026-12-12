import { formatClock } from './format'

type Props = {
  remaining: number
  total?: number
  label?: string
  closedLabel?: string
}

/** Shows time left in a bid window. Urgent under one minute. */
export function Timer({
  remaining,
  total = 1200,
  label = 'Bidding closes in',
  closedLabel = 'Bidding closed',
}: Props) {
  const closed = remaining <= 0
  const urgent = !closed && remaining < 60
  const pct = Math.min(100, Math.max(0, (remaining / total) * 100))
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
      <div className="timer__track" aria-hidden="true">
        <div className="timer__bar" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
