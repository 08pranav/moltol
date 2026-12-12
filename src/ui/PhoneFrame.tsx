import type { ReactNode } from 'react'

type Props = { title: string; children: ReactNode }

export function PhoneFrame({ title, children }: Props) {
  return (
    <div className="phone">
      <div className="phone__bar">
        <span className="phone__avatar" aria-hidden="true" />
        <span>{title}</span>
      </div>
      <div className="phone__screen">{children}</div>
    </div>
  )
}
