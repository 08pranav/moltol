import type { ReactNode } from 'react'
import { useMandi } from './MandiProvider'
import { go } from './nav'
import { ROLE_LABEL, type Role } from './types'
import { FarmerView } from './FarmerView'
import { SpokeView } from './SpokeView'
import { HubView } from './HubView'
import { BuyerView } from './BuyerView'

const VIEWS: Record<Role, () => ReactNode> = {
  farmer: () => <FarmerView />,
  spoke: () => <SpokeView />,
  hub: () => <HubView />,
  buyer: () => <BuyerView />,
}

const WHO: Record<Role, string> = {
  farmer: 'Santosh Gaikwad',
  spoke: 'Lasalgaon Spoke desk',
  hub: 'Nashik Hub desk',
  buyer: 'Pune Fresh Traders',
}

export function Shell({ role, compact }: { role: Role; compact?: boolean }) {
  const { now } = useMandi()
  const date = new Date(now).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  return (
    <div className="md-shell">
      <header className="md-top">
        <div>
          <p className="md-eyebrow">{ROLE_LABEL[role]}</p>
          <h2>{WHO[role]}</h2>
          <p className="md-meta">{date}</p>
        </div>
        {!compact && (
          <button type="button" className="md-link" onClick={() => go('/')}>
            Switch role
          </button>
        )}
      </header>
      {VIEWS[role]()}
    </div>
  )
}
