import { useState, type FormEvent } from 'react'
import { useMandi } from './MandiProvider'
import { ago, rupees, sortedBids, topBid, wonBid } from './store'
import {
  Empty,
  GradeChip,
  PriceBoard,
  Stat,
  Tabs,
  TermsChip,
  Tracker,
  VsMandi,
  priceVerdict,
} from './parts'
import { HUBS, MANDI_PRICE, SPOKES, isRisky, termsLabel, type Bid, type Lot } from './types'

type Tab = 'lots' | 'bids'

function LotCard({ lot, onBids }: { lot: Lot; onBids: () => void }) {
  const top = topBid(lot)
  const won = wonBid(lot)
  return (
    <article className="md-card">
      <header className="md-card__head">
        <h3>{lot.crop}</h3>
        <GradeChip grade={lot.grade} />
      </header>
      <p className="md-meta">
        {lot.qtl.toLocaleString('en-IN')} q · {lot.spoke}
      </p>
      <Tracker lot={lot} />
      <p className="md-meta">Going to {lot.hub}</p>
      {won ? (
        <p className="md-banner md-banner--ok">
          Sold to {won.buyer} at {rupees(won.price)}/q
        </p>
      ) : (
        <button type="button" className="md-link" onClick={onBids} disabled={!lot.bids.length}>
          {lot.bids.length
            ? `${lot.bids.length} bid${lot.bids.length > 1 ? 's' : ''}, top ${rupees(top!.price)}/q`
            : lot.grade
              ? 'Waiting for the first bid'
              : 'Bids open once the spoke grades it'}
        </button>
      )}
    </article>
  )
}

function AddLot({ onDone }: { onDone: () => void }) {
  const { dispatch } = useMandi()
  const [crop, setCrop] = useState(Object.keys(MANDI_PRICE)[0])
  const [qty, setQty] = useState('')
  const [spoke, setSpoke] = useState(SPOKES[0])
  const [hub, setHub] = useState(HUBS[0])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const n = Number(qty)
    if (!(n > 0)) return
    dispatch({ type: 'list', crop, qtl: n, spoke, hub, at: Date.now() })
    onDone()
  }

  return (
    <form className="md-card md-form" onSubmit={submit}>
      <h3>List a new lot</h3>
      <label>
        Crop
        <select value={crop} onChange={(e) => setCrop(e.target.value)}>
          {Object.keys(MANDI_PRICE).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        Quantity (quintals)
        <input
          inputMode="numeric"
          value={qty}
          onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))}
          placeholder="e.g. 100"
          required
        />
      </label>
      <label>
        Drop at spoke
        <select value={spoke} onChange={(e) => setSpoke(e.target.value)}>
          {SPOKES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label>
        Preferred hub
        <select value={hub} onChange={(e) => setHub(e.target.value)}>
          {HUBS.map((h) => (
            <option key={h}>{h}</option>
          ))}
        </select>
      </label>
      <button type="submit" className="md-btn">
        List lot
      </button>
    </form>
  )
}

function Bids({ lot }: { lot: Lot }) {
  const { dispatch, now } = useMandi()
  const bids = sortedBids(lot)
  const won = wonBid(lot)
  const [asking, setAsking] = useState<string | null>(null)
  const accept = (b: Bid) => {
    dispatch({ type: 'accept', lotId: lot.id, bidId: b.id })
    setAsking(null)
  }
  return (
    <section>
      <p className="md-eyebrow">
        {lot.crop} · Grade {lot.grade} · {lot.qtl.toLocaleString('en-IN')} q
      </p>
      <h3>Buyer bids</h3>
      <ul className="md-list">
        {bids.map((b, i) => (
          <li key={b.id} className={`md-bid ${won?.id === b.id ? 'md-bid--won' : ''}`}>
            <span className="md-bid__rank">{String(i + 1).padStart(2, '0')}</span>
            <div className="md-bid__body">
              <strong>{b.buyer}</strong>
              {i === 0 && !won && <span className="md-chip md-chip--top">Highest</span>}
              <span className="md-meta">{ago(b.at, now)}</span>
              <TermsChip terms={b.terms} />
              <VsMandi crop={lot.crop} price={b.price} />
            </div>
            <div className="md-bid__price">
              <strong>{rupees(b.price)}/q</strong>
              <span className="md-meta">{rupees(b.price * lot.qtl)}</span>
              {won ? (
                won.id === b.id && <span className="md-chip md-chip--ok">Accepted</span>
              ) : (
                <button type="button" className="md-btn md-btn--sm" onClick={() => setAsking(b.id)}>
                  Accept
                </button>
              )}
            </div>
            {asking === b.id && !won && (
              <div className={`md-confirm ${isRisky(b.terms) ? 'md-confirm--risky' : ''}`}>
                <p>
                  Sell {lot.qtl.toLocaleString('en-IN')} q to <strong>{b.buyer}</strong> for{' '}
                  <strong>{rupees(b.price * lot.qtl)}</strong>. {termsLabel(b.terms)}.
                </p>
                {isRisky(b.terms) && (
                  <p>
                    <strong>Risk:</strong> you are paid {b.terms.kind === 'days' ? b.terms.n : 0}{' '}
                    days after delivery and carry the risk of late or no payment.
                  </p>
                )}
                {(() => {
                  const v = priceVerdict(lot.crop, b.price)
                  return v ? (
                    <p className={v.below ? 'md-verdict md-verdict--below' : 'md-verdict'}>
                      {v.below ? 'Below mandi: ' : 'Fair price check: '}
                      {v.text}
                    </p>
                  ) : null
                })()}
                <div className="md-confirm__actions">
                  <button type="button" className="md-btn md-btn--sm" onClick={() => accept(b)}>
                    Confirm sale
                  </button>
                  <button
                    type="button"
                    className="md-btn md-btn--sm md-btn--ghost"
                    onClick={() => setAsking(null)}
                  >
                    Back
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {won && (
        <p className="md-banner md-banner--ok">
          Accepted. The hub will release the lot to {won.buyer};{termsLabel(won.terms)}.
        </p>
      )}
    </section>
  )
}

export function FarmerView() {
  const { state } = useMandi()
  const [tab, setTab] = useState<Tab>('lots')
  const [adding, setAdding] = useState(false)
  const [pick, setPick] = useState<string | null>(null)

  const lots = state.lots
  const open = lots.filter((l) => l.grade && !l.won).length
  const bidCount = lots.reduce((n, l) => n + l.bids.length, 0)
  const withBids = lots.filter((l) => l.bids.length)
  const picked = withBids.find((l) => l.id === pick) ?? withBids[0]

  const showBids = (id: string) => {
    setPick(id)
    setTab('bids')
  }

  return (
    <div className="md-view">
      <div className="md-stats">
        <Stat label="Lots" value={lots.length} note="this season" />
        <Stat label="Open for bids" value={open} note="being seen" />
        <Stat label="Bids" value={bidCount} note="from buyers" />
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { id: 'lots', label: 'My lots' },
          { id: 'bids', label: `Bids ${bidCount}` },
        ]}
      />
      {tab === 'lots' ? (
        <>
          <PriceBoard />
          {adding ? (
            <AddLot onDone={() => setAdding(false)} />
          ) : (
            <button type="button" className="md-btn md-btn--wide" onClick={() => setAdding(true)}>
              + List a new lot
            </button>
          )}
          {lots.map((l) => (
            <LotCard key={l.id} lot={l} onBids={() => showBids(l.id)} />
          ))}
        </>
      ) : picked ? (
        <>
          {withBids.length > 1 && (
            <div className="md-pills">
              {withBids.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  aria-pressed={l.id === picked.id}
                  className="md-pill"
                  onClick={() => setPick(l.id)}
                >
                  {l.crop}
                </button>
              ))}
            </div>
          )}
          <Bids lot={picked} />
        </>
      ) : (
        <Empty>No bids yet. They appear once the spoke has graded a lot.</Empty>
      )}
    </div>
  )
}
