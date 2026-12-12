import type { HTMLAttributes } from 'react'

type Props = HTMLAttributes<HTMLElement> & { tone?: 'default' | 'top'; flat?: boolean }

export function Card({ tone = 'default', flat, className = '', ...rest }: Props) {
  const cls = ['card', tone === 'top' && 'card--top', flat && 'card--flat', className]
    .filter(Boolean)
    .join(' ')
  return <section className={cls} {...rest} />
}
