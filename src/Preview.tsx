import { useMemo, useState } from 'react'
import { BidTag, Button, Chip, MonoNumber, PhoneFrame, formatClock } from './ui'
import { CropPhoto } from './channels/web/CropPhoto'
import './Preview.css'

type Lot = {
  id: string
  produce: string
  qty: number
  grade: string
  hub: string
  km: number
  top: number | null
  closes: number
  mine?: boolean
}

const lots: Lot[] = [
  {
    id: 'LOT 0417',
    produce: 'Onion, red',
    qty: 20,
    grade: 'B+',
    hub: 'Nashik N-2',
    km: 14,
    top: 2150,
    closes: 912,
  },
  {
    id: 'LOT 0418',
    produce: 'Onion, red',
    qty: 35,
    grade: 'A',
    hub: 'Lasalgaon L-1',
    km: 22,
    top: 2310,
    closes: 44,
  },
  {
    id: 'LOT 0412',
    produce: 'Onion, pink',
    qty: 12,
    grade: 'B',
    hub: 'Nashik N-2',
    km: 9,
    top: 1980,
    closes: 1105,
  },
  {
    id: 'LOT 0420',
    produce: 'Onion, red',
    qty: 50,
    grade: 'B+',
    hub: 'Pimpalgaon P-3',
    km: 31,
    top: null,
    closes: 1188,
  },
  {
    id: 'LOT 0409',
    produce: 'Onion, red',
    qty: 8,
    grade: 'C+',
    hub: 'Lasalgaon L-1',
    km: 27,
    top: 1720,
    closes: 361,
  },
]

const navItems = ['Live lots', 'My bids', 'Hubs', 'Settings']

export default function Preview() {
  const [sort, setSort] = useState<'closes' | 'top'>('closes')
  const [stampKey, setStampKey] = useState(0)
  const [selected, setSelected] = useState(lots[0].id)
  const [sold, setSold] = useState(false)

  const rows = useMemo(
    () =>
      [...lots].sort((a, b) =>
        sort === 'closes' ? a.closes - b.closes : (b.top ?? 0) - (a.top ?? 0),
      ),
    [sort],
  )
  const lot = lots.find((l) => l.id === selected) ?? lots[0]

  return (
    <>
      <a className="skip-link" href="#board">
        Skip to buyer board
      </a>
      <div className="pv">
        <section className="pv__farmer" aria-label="Farmer chat">
          <PhoneFrame title="मोलतोल" subtitle="खरीदार आपके माल पर बोली लगा रहे हैं" initial="M">
            <div className="chat" lang="hi">
              <div className="bubble bubble--out">
                <div className="bubble__photo">
                  <CropPhoto crop="onion" alt="Pile of red onions on a jute sack (sample image)" />
                </div>
                <p>20 क्विंटल</p>
                <span className="bubble__time">10:02</span>
              </div>
              <div className="bubble bubble--in">
                <p>माल दर्ज हो गया। अगले 20 मिनट में खरीदार बोली लगाएँगे।</p>
                <span className="bubble__time">10:02</span>
              </div>
              <div className="bubble bubble--in bubble--tag">
                <BidTag lotId="LOT 0417" meta="सबसे ऊँची बोली · 10:14" top>
                  <div className="chat__price" key={stampKey}>
                    <span className="stamp">
                      <MonoNumber value={2150} prefix="₹" large />
                    </span>
                    <span className="chat__unit">प्रति क्विंटल</span>
                  </div>
                  <p className="fig__demo chat__demo">demo data</p>
                  <div className="chat__chips">
                    <Chip tone="verified">सत्यापित खरीदार</Chip>
                    <Chip>हब: नासिक N-2</Chip>
                  </div>
                </BidTag>
                <p className="chat__ask">बेचना है? &ldquo;हाँ&rdquo; लिखें।</p>
              </div>
              {sold ? (
                <div className="bubble bubble--out">
                  <p>हाँ</p>
                  <span className="bubble__time">10:15</span>
                </div>
              ) : (
                <div className="chat__actions">
                  <Button variant="confirm" size="lg" block onClick={() => setSold(true)}>
                    हाँ, बेचें
                  </Button>
                  <Button block>अभी नहीं</Button>
                </div>
              )}
              {sold && (
                <div className="bubble bubble--in">
                  <p>पक्का। कल सुबह 9 से 11 के बीच हब पर माल लाएँ। तौल के बाद भुगतान जारी होगा।</p>
                  <span className="bubble__time">10:15</span>
                </div>
              )}
            </div>
          </PhoneFrame>
          <div className="pv__tools">
            <Button size="sm" onClick={() => setStampKey((k) => k + 1)}>
              Replay stamp
            </Button>
            <Button size="sm" onClick={() => setSold(false)}>
              Reset chat
            </Button>
          </div>
        </section>

        <section id="board" className="board" aria-label="Buyer board">
          <nav className="board__rail" aria-label="Main">
            <div className="board__brand">
              <span className="board__mark" aria-hidden="true">
                M
              </span>
              <span>Moltol</span>
            </div>
            <ul>
              {navItems.map((n, i) => (
                <li key={n}>
                  <a href="#board" aria-current={i === 0 ? 'page' : undefined}>
                    {n}
                  </a>
                </li>
              ))}
            </ul>
            <p className="board__verified">
              <Chip tone="verified">Verified buyer</Chip>
            </p>
          </nav>

          <div className="board__main">
            <header className="board__head">
              <div>
                <h2>Live lots</h2>
                <p className="board__sub">5 open · all figures are demo data</p>
              </div>
              <div className="board__filters" role="group" aria-label="Filters">
                <Chip>Onion</Chip>
                <Chip>Within 40 km</Chip>
                <Chip tone="grade">Grade B and above</Chip>
              </div>
            </header>

            <div className="board__grid">
              <div className="board__tablewrap">
                <table className="lots">
                  <caption className="sr">Open lots</caption>
                  <thead>
                    <tr>
                      <th scope="col">Lot</th>
                      <th scope="col">Quantity</th>
                      <th scope="col">Indicative grade</th>
                      <th scope="col">Hub</th>
                      <th scope="col" aria-sort={sort === 'top' ? 'descending' : 'none'}>
                        <button className="lots__sort" onClick={() => setSort('top')}>
                          Top bid
                        </button>
                      </th>
                      <th scope="col" aria-sort={sort === 'closes' ? 'ascending' : 'none'}>
                        <button className="lots__sort" onClick={() => setSort('closes')}>
                          Closes in
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((l) => (
                      <tr
                        key={l.id}
                        className={l.id === selected ? 'is-selected' : undefined}
                        onClick={() => setSelected(l.id)}
                      >
                        <th scope="row">
                          <button
                            className="lots__id"
                            aria-pressed={l.id === selected}
                            onClick={() => setSelected(l.id)}
                          >
                            {l.id}
                          </button>
                          <span className="lots__produce">{l.produce}</span>
                        </th>
                        <td>
                          <MonoNumber value={l.qty} suffix=" q" />
                        </td>
                        <td>
                          <Chip tone="grade">{l.grade}</Chip>
                        </td>
                        <td>
                          {l.hub}
                          <span className="lots__km">{l.km} km</span>
                        </td>
                        <td>
                          {l.top ? (
                            <MonoNumber value={l.top} prefix="₹" />
                          ) : (
                            <span className="lots__none">No bids yet</span>
                          )}
                        </td>
                        <td>
                          <span className={`lots__clock${l.closes < 60 ? ' is-urgent' : ''}`}>
                            {formatClock(l.closes)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <aside className="ladder" aria-label={`Bid on ${lot.id}`}>
                <div className="ladder__info">
                  <h3 className="tag__id">{lot.id}</h3>
                  <p className="board__sub">
                    {lot.produce} · {lot.qty} quintal · grade {lot.grade} (indicative)
                  </p>
                  <p className="ladder__label">Top bid</p>
                  <p className="ladder__top">
                    {lot.top ? (
                      <span className="stamp" key={`${lot.id}-${stampKey}`}>
                        <MonoNumber value={lot.top} prefix="₹" large />
                      </span>
                    ) : (
                      <span className="lots__none">No bids yet</span>
                    )}
                  </p>
                </div>
                <div className="ladder__action">
                  <p className="ladder__label">Your bid, per quintal</p>
                  <div className="ladder__steps">
                    {[10, 25, 50].map((step) => (
                      <Button key={step} size="sm">
                        +₹{step}
                      </Button>
                    ))}
                  </div>
                  <Button variant="primary" size="lg" block>
                    Place bid
                  </Button>
                  <p className="ladder__note">
                    Payment is released at the hub on weigh-in. The farmer pays nothing.
                  </p>
                </div>
              </aside>
            </div>
          </div>
        </section>
      </div>
    </>
  )
}
