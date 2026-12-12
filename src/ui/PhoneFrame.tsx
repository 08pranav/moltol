import type { ReactNode } from 'react'

type Props = { title: string; subtitle?: string; initial?: string; children: ReactNode }

export function PhoneFrame({ title, subtitle, initial = 'M', children }: Props) {
  return (
    <div className="phone">
      <div className="phone__inner">
        <div className="phone__bar">
          <span className="phone__avatar" aria-hidden="true">
            {initial}
          </span>
          <span>
            {title}
            {subtitle && <span className="phone__sub">{subtitle}</span>}
          </span>
        </div>
        <div className="phone__screen">{children}</div>
      </div>
    </div>
  )
}
