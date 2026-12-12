import { formatInr } from './format'

type Props = {
  value: number
  prefix?: string
  suffix?: string
  large?: boolean
  /** adds the "demo data" label; every rupee figure on screen should set this */
  demo?: boolean
}

/** Tabular numerals for prices, quantities and bids. */
export function MonoNumber({ value, prefix = '', suffix = '', large, demo }: Props) {
  return (
    <span>
      <span className={`fig${large ? ' fig--lg' : ''}`}>
        {prefix}
        {formatInr(value)}
        {suffix}
      </span>
      {demo && <span className="fig__demo">demo data</span>}
    </span>
  )
}
