import type { ButtonHTMLAttributes } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'secondary' | 'primary' | 'confirm'
  size?: 'sm' | 'md' | 'lg'
  block?: boolean
}

export function Button({
  variant = 'secondary',
  size = 'md',
  block,
  className = '',
  ...rest
}: Props) {
  const cls = [
    'btn',
    variant !== 'secondary' && `btn--${variant}`,
    size !== 'md' && `btn--${size}`,
    block && 'btn--block',
    className,
  ]
    .filter(Boolean)
    .join(' ')
  return <button type="button" className={cls} {...rest} />
}
