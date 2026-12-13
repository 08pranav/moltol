import { useMandi } from './MandiProvider'
import { rupees, wonBid } from './store'
import { Empty, GradeChip, Stat, Tracker } from './parts'
import type { Lot } from './types'

function Card({ lot }: { lot: Lot }) {
  const { dispatch } = useMandi()
  const won = wonBid(lot)
  return (
    <article className="md-card">
      <header className="md-card__head">
        <h3>{lot.crop}</h3>
        <GradeChip grade={lot.grade} />
      </header>
      <p className="md-meta">
        {lot.qtl.toLocaleString('en-IN')} q · {lot.spoke} → {lot.hub}
      </p>
      <Tracker lot={lot} />
      {lot.stage === 'spoke' && (
        <button
          type="button"
          className="md-btn"
          onClick={() => dispatch({ type: 'store', lotId: lot.id })}
        >
          Verify and store
        </button>
      )}
      {lot.stage === 'hub' && !won && (
        <p className="md-banner">Stored. Waiting for the farmer to accept a bid.</p>
      )}
      {lot.stage === 'hub' && won && (
        <>
          <p className="md-banner md-banner--ok">
            Sold to {won.buyer}, {rupees(won.price * lot.qtl)}
          </p>
          <button
            type="button"
            className="md-btn"
            onClick={() => dispatch({ type: 'release', lotId: lot.id })}
          >
            Release to buyer
          </button>
        </>
      )}
      {lot.stage === 'buyer' && <p className="md-banner md-banner--ok">Released to the buyer.</p>}
    </article>
  )
}

export function HubView() {
  const { state } = useMandi()
  const here = state.lots.filter((l) => l.stage === 'spoke' || l.stage === 'hub')
  const gone = state.lots.filter((l) => l.stage === 'buyer')
  const ready = here.filter((l) => l.stage === 'hub' && l.won).length
  return (
    <div className="md-view">
      <div className="md-stats">
        <Stat label="At hub" value={here.length} note="in transit or stored" />
        <Stat label="To release" value={ready} note="sold" />
        <Stat label="Released" value={gone.length} note="to buyers" />
      </div>
      <h3>Lots for this hub</h3>
      {here.length ? (
        here.map((l) => <Card key={l.id} lot={l} />)
      ) : (
        <Empty>No lots yet. Graded lots arrive from the spokes.</Empty>
      )}
      {gone.map((l) => (
        <Card key={l.id} lot={l} />
      ))}
    </div>
  )
}
