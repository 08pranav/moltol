type Props = { rope?: boolean; label?: string }

export function Divider({ rope, label }: Props) {
  if (label) {
    return (
      <div className="divider--label" role="separator" aria-label={label}>
        {label}
      </div>
    )
  }
  if (rope) return <div className="divider divider--rope" role="separator" />
  return <hr className="divider" />
}
