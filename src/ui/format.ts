/** Indian digit grouping: 1234567 -> 12,34,567 */
export function formatInr(value: number): string {
  return Math.round(value).toLocaleString('en-IN')
}

/** Seconds -> mm:ss, clamped at zero */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const mm = String(Math.floor(s / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${mm}:${ss}`
}
