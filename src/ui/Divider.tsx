type Props = { soft?: boolean; label?: string }

export function Divider({ soft, label }: Props) {
  if (label) {
    return (
      <div className="divider--label" role="separator" aria-label={label}>
        {label}
      </div>
    )
  }
  return <hr className={`divider${soft ? ' divider--soft' : ''}`} />
}
