import { useState } from 'react'
import { useMandi } from './MandiProvider'
import { ago, openForBids, rupees, topBid, wonBid } from './store'
import { Empty, GradeChip, Stat, Tabs, TermsChip, VsMandi } from './parts'
import {
  DEFAULT_TERMS,
  MANDI_PRICE,
  TERM_CHOICES,
  isRisky,
  termsKey,
  termsLabel,
  type Lot,
  type Terms,
} from './types'

export const BUYER = 'Pune Fresh Traders'

function BidBox({ lot }: { lot: Lot }) {
  const { dispatch } = useMandi()
  const top = topBid(lot)
  const mine = lot.bids.find((b) => b.buyer === BUYER)
  const [price, setPrice] = useState(
    String(mine?.price ?? (top ? top.price + 10 : (MANDI_PRICE[lot.crop] ?? 1800))),
  )
  const [terms, setTerms] = useState<Terms>(mine?.terms ?? DEFAULT_TERMS)
  const n = Number(price)
  return (
    <div className="md-form">
      <div className="md-inline">
        <label>
          Your bid (₹/q)
          <input
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))}
          />
        </label>
        <label>
          Payment
          <select
            value={termsKey(terms)}
            onChange={(e) =>
              setTerms(TERM_CHOICES.find((t) => termsKey(t) === e.target.value) ?? DEFAULT_TERMS)
            }
          >
            {TERM_CHOICES.map((t) => (
              <option key={termsKey(t)} value={termsKey(t)}>
                {isRisky(t) ? '⚠ ' : ''}
                {termsLabel(t)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {isRisky(terms) && (
        <p className="md-banner md-banner--warn">Credit terms are shown to the farmer as a risk.</p>
      )}
      <p className="md-meta">Total {n > 0 ? rupees(n * lot.qtl) : '—'}</p>
      <button
        type="button"
        className="md-btn"
        disabled={!(n > 0)}
        onClick={() =>
          dispatch({ type: 'bid', lotId: lot.id, buyer: BUYER, price: n, terms, at: Date.now() })
        }
      >
        {mine ? 'Update bid' : 'Place bid'}
      </button>
    </div>
  )
}

function Card({ lot }: { lot: Lot }) {
  const { now } = useMandi()
  const top = topBid(lot)
  const mine = lot.bids.find((b) => b.buyer === BUYER)
  const leading = top && mine && top.id === mine.id
  return (
    <article className="md-card">
      <header className="md-card__head">
        <h3>{lot.crop}</h3>
        <GradeChip grade={lot.grade} />
      </header>
      <p className="md-meta">
        {lot.qtl.toLocaleString('en-IN')} q · {lot.hub} · listed {ago(lot.listedAt, now)}
      </p>
      <p className="md-top">
        {top ? (
          <>
            Top bid <strong>{rupees(top.price)}/q</strong>{' '}
            <VsMandi crop={lot.crop} price={top.price} />
          </>
        ) : (
          'No bids yet. Be the first.'
        )}
      </p>
      {mine && (
        <p className={`md-banner ${leading ? 'md-banner--ok' : 'md-banner--warn'}`}>
          {leading ? 'You are leading' : `Outbid: top is ${rupees(top!.price)}/q`} ·{' '}
          <TermsChip terms={mine.terms} />
        </p>
      )}
      <BidBox lot={lot} />
    </article>
  )
}

type Tab = 'browse' | 'mine'

export function BuyerView() {
  const { state } = useMandi()
  const [tab, setTab] = useState<Tab>('browse')
  const open = state.lots.filter(openForBids)
  const mine = state.lots.filter((l) => l.bids.some((b) => b.buyer === BUYER))
  const wins = mine.filter((l) => wonBid(l)?.buyer === BUYER)
  return (
    <div className="md-view">
      <div className="md-stats">
        <Stat label="Open lots" value={open.length} note="graded, unsold" />
        <Stat label="My bids" value={mine.length} note="placed" />
        <Stat label="Won" value={wins.length} note="to collect" />
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { id: 'browse', label: 'Browse lots' },
          { id: 'mine', label: 'My bids' },
        ]}
      />
      {tab === 'browse' ? (
        open.length ? (
          open.map((l) => <Card key={l.id} lot={l} />)
        ) : (
          <Empty>No graded lots are open right now.</Empty>
        )
      ) : mine.length ? (
        <ul className="md-list">
          {mine.map((l) => {
            const b = l.bids.find((x) => x.buyer === BUYER)!
            const w = wonBid(l)
            return (
              <li key={l.id} className="md-row">
                <strong>{l.crop}</strong>
                <span className="md-meta">
                  {rupees(b.price)}/q · {l.qtl.toLocaleString('en-IN')} q
                </span>
                <span
                  className={`md-chip ${w ? (w.buyer === BUYER ? 'md-chip--ok' : 'md-chip--credit') : 'md-chip--pending'}`}
                >
                  {w ? (w.buyer === BUYER ? 'Won' : 'Lost') : 'Open'}
                </span>
              </li>
            )
          })}
        </ul>
      ) : (
        <Empty>You have not bid yet.</Empty>
      )}
    </div>
  )
}
