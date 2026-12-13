import type { ReactNode } from 'react'

type Props = {
  title?: string
  subtitle?: string
  initial?: string
  /** Render only the device shell; the content supplies its own header and body */
  bare?: boolean
  className?: string
  children: ReactNode
}

export function PhoneFrame({
  title = '',
  subtitle,
  initial = 'M',
  bare,
  className = '',
  children,
}: Props) {
  return (
    <div className={`phone ${className}`.trim()}>
      <div className="phone__inner">
        {bare ? (
          children
        ) : (
          <>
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
          </>
        )}
      </div>
    </div>
  )
}
