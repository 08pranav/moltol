import { useMandi } from './MandiProvider'
import { Shell } from './Shell'
import { ROLE_LABEL, type Role } from './types'

const ROLES: Role[] = ['farmer', 'spoke', 'hub', 'buyer']

/** All four roles on one screen, sharing one set of lots. */
export function Demo() {
  const { reset } = useMandi()
  return (
    <main className="md-demo">
      <header className="md-demo__bar">
        <h1>Moltol</h1>
        <p className="md-meta">
          One lot, four people. Act in any phone and watch the others change. Demo data.
        </p>
        <button type="button" className="md-btn md-btn--sm" onClick={reset}>
          Reset demo
        </button>
      </header>
      <div className="md-demo__row">
        {ROLES.map((r) => (
          <section key={r} className="md-phone" aria-label={ROLE_LABEL[r]}>
            <div className="md-phone__screen">
              <Shell role={r} compact />
            </div>
          </section>
        ))}
      </div>
    </main>
  )
}
