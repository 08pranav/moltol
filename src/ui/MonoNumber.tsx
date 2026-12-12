import { formatInr } from './format'

type Props = {
  value: number
  prefix?: string
  suffix?: string
  large?: boolean
  /** adds the "demo data" label; every rupee figure on screen should set this */
  demo?: boolean
}

export function MonoNumber({ value, prefix = '', suffix = '', large, demo }: Props) {
  return (
    <span>
      <span className={`mono${large ? ' mono--lg' : ''}`}>
        {prefix}
        {formatInr(value)}
        {suffix}
      </span>
      {demo && <span className="mono__demo">demo data</span>}
    </span>
  )
}
