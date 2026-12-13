import { useState } from 'react'
import { useMandi } from './MandiProvider'
import { Empty, GradeChip, Stat } from './parts'
import type { Grade, Lot } from './types'

function Intake({ lot }: { lot: Lot }) {
  const { dispatch } = useMandi()
  const [qty, setQty] = useState(String(lot.qtl))
  const [grade, setGrade] = useState<Grade>('A')
  return (
    <article className="md-card md-form">
      <header className="md-card__head">
        <h3>{lot.crop}</h3>
        <span className="md-chip md-chip--pending">At farm gate</span>
      </header>
      <p className="md-meta">
        Farmer says {lot.qtl.toLocaleString('en-IN')} q · {lot.spoke} → {lot.hub}
      </p>
      <label>
        Weighed on arrival (quintals)
        <input
          inputMode="numeric"
          value={qty}
          onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))}
        />
      </label>
      <fieldset className="md-grades">
        <legend>Grade</legend>
        {(['A', 'B', 'C'] as Grade[]).map((g) => (
          <label key={g} className="md-grades__opt">
            <input
              type="radio"
              name={`grade-${lot.id}`}
              checked={grade === g}
              onChange={() => setGrade(g)}
            />
            <span>{g}</span>
          </label>
        ))}
      </fieldset>
      <button
        type="button"
        className="md-btn"
        disabled={!(Number(qty) > 0)}
        onClick={() => dispatch({ type: 'grade', lotId: lot.id, qtl: Number(qty), grade })}
      >
        Receive and open for bids
      </button>
    </article>
  )
}

export function SpokeView() {
  const { state } = useMandi()
  const waiting = state.lots.filter((l) => l.stage === 'farm')
  const done = state.lots.filter((l) => l.stage !== 'farm')
  return (
    <div className="md-view">
      <div className="md-stats">
        <Stat label="To receive" value={waiting.length} note="at farm gate" />
        <Stat label="Graded" value={done.length} note="sent on" />
      </div>
      <h3>Waiting to be graded</h3>
      {waiting.length ? (
        waiting.map((l) => <Intake key={l.id} lot={l} />)
      ) : (
        <Empty>Nothing waiting. New farmer lots show up here.</Empty>
      )}
      <h3>Already graded</h3>
      <ul className="md-list">
        {done.map((l) => (
          <li key={l.id} className="md-row">
            <strong>{l.crop}</strong>
            <span className="md-meta">{l.qtl.toLocaleString('en-IN')} q</span>
            <GradeChip grade={l.grade} />
          </li>
        ))}
      </ul>
    </div>
  )
}
