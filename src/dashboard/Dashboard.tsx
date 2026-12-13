import { useState } from 'react'
import {
  DEFAULT_TERMS,
  DEMO_HUB,
  DEMO_MANDI,
  TERM_OPTIONS,
  dashboardView,
  isCredit,
  termKey,
  vsMandi,
  type Lot,
  type PayTerm,
} from '../engine'
import { termText } from '../i18n'
import { Button, Chip, formatInr } from '../ui'
import { bidOffer } from '../data/script'
import { CropPhoto } from '../channels/web/CropPhoto'
import { YOU, type DemoSession } from '../channels/web/session'
import { useEngineNow, useSessionLot } from '../channels/web/useSession'
import './dashboard.css'

const CROP_NAME = { onion: 'Onion', tomato: 'Tomato', potato: 'Potato' } as const

function countdown(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

function Empty() {
  return (
    <section className="dash dash--empty" aria-label="Lot">
      <h2>No lot yet</h2>
      <p>A lot appears here as soon as a farmer posts one in the chat.</p>
    </section>
  )
}

function Live({ lot, session, now }: { lot: Lot; session: DemoSession; now: number }) {
  const view = dashboardView(lot, session.buyers)
  const mandi = DEMO_MANDI.pricePerQuintal[lot.crop]
  const open = lot.status === 'open'
  const remaining = open && lot.closesAt !== null ? lot.closesAt - now : 0
  const urgent = open && remaining < 60_000
  const yourTop = view.bids[0] && lot.bids[lot.bids.length - 1].buyerId === YOU.id
  const delta = view.topBid !== null ? vsMandi(view.topBid, lot.crop).percent : null

  const offer = bidOffer(lot, mandi)
  const [terms, setTerms] = useState<PayTerm>(DEFAULT_TERMS)
  const bid = () => session.bid(YOU.id, offer, terms)

  return (
    <section className="dash" aria-label="Lot">
      <div className="dash__lot">
        <div className="dash__photo">
          <CropPhoto crop={lot.crop} alt={`Sample photo of ${lot.crop}`} />
        </div>
        <div className="dash__facts">
          <p className="dash__id">{lot.id}</p>
          <h2>
            {CROP_NAME[lot.crop]}, {lot.quantityQuintal} quintal
          </h2>
          <div className="dash__chips">
            <Chip tone="grade">Indicative grade {view.grade.label}</Chip>
            <Chip>{DEMO_HUB.name}</Chip>
          </div>
          <p className="dash__trust">Hub weighs and grades before payment.</p>
        </div>
      </div>

      <div
        className={`dash__clock${urgent ? ' is-urgent' : ''}${open ? '' : ' is-closed'}`}
        role="timer"
        aria-label={open ? `Bidding closes in ${countdown(remaining)}` : 'Bidding closed'}
      >
        <span className="dash__clock-label">{open ? 'Bidding closes in' : 'Bidding closed'}</span>
        <span className="dash__clock-time" data-testid="countdown">
          {countdown(remaining)}
        </span>
        {lot.extensions > 0 && open && (
          <span className="dash__extended">Extended by a late bid</span>
        )}
      </div>

      <div className="dash__action">
        {open ? (
          <>
            <label className="dash__terms">
              <span>Payment</span>
              <select
                value={termKey(terms)}
                onChange={(e) =>
                  setTerms(TERM_OPTIONS.find((o) => termKey(o) === e.target.value) ?? DEFAULT_TERMS)
                }
              >
                {TERM_OPTIONS.map((o) => (
                  <option key={termKey(o)} value={termKey(o)}>
                    {isCredit(o) ? '⚠ ' : ''}
                    {termText('en', o)}
                  </option>
                ))}
              </select>
            </label>
            <Button variant="primary" size="lg" block onClick={bid} data-testid="bid-button">
              Bid ₹{formatInr(offer)}
            </Button>
          </>
        ) : (
          <p className="dash__outcome" role="status">
            {lot.outcome === 'sold' && lot.sale
              ? `Sold at ₹${formatInr(lot.sale.amount)} per quintal`
              : lot.outcome === 'no-bids'
                ? 'Closed with no bids'
                : 'Closed. The farmer did not accept a bid.'}
          </p>
        )}
        {open && yourTop && <p className="dash__you">You hold the top bid.</p>}
      </div>

      <p className="dash__mandi">
        Mandi price today: <span className="dash__num">₹{formatInr(mandi)}</span> per quintal{' '}
        <span className="dash__demo">demo data</span>
        {delta !== null && (
          <span className="dash__vs">
            {' '}
            {delta === 0
              ? 'Top bid matches it.'
              : `Top bid is ${Math.abs(delta)}% ${delta > 0 ? 'above' : 'below'} it.`}
          </span>
        )}
      </p>

      <h3 className="dash__ladder-title">Bids</h3>
      {view.bids.length === 0 ? (
        <p className="dash__none">No bids yet. The first bid sets the price.</p>
      ) : (
        <ol className="dash__ladder" data-testid="ladder">
          {view.bids.map((b, i) => (
            <li key={b.bidId} className={i === 0 ? 'is-top' : undefined}>
              <span className="dash__amount">₹{formatInr(b.amount)}</span>
              <span className="dash__who">
                {b.alias}
                {b.badges.includes('verified') && <span className="dash__ver"> verified</span>}
              </span>
              <span className={`dash__term${isCredit(b.terms) ? ' is-credit' : ''}`}>
                {isCredit(b.terms) ? '⚠ ' : ''}
                {termText('en', b.terms)}
              </span>
              {i === 0 && <span className="dash__toptag">Top bid</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/** The buyer's view of the one live lot. Reads from the shared session. */
export function Dashboard({ session }: { session: DemoSession }) {
  const lot = useSessionLot(session)
  const now = useEngineNow(session)
  return lot ? <Live lot={lot} session={session} now={now} /> : <Empty />
}
