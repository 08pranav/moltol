import type { HTMLAttributes } from 'react'

type Props = HTMLAttributes<HTMLElement> & { tone?: 'default' | 'sack'; flat?: boolean }

export function Card({ tone = 'default', flat, className = '', ...rest }: Props) {
  const cls = ['card', tone === 'sack' && 'card--sack', flat && 'card--flat', className]
    .filter(Boolean)
    .join(' ')
  return <section className={cls} {...rest} />
}
