import { useState, type ReactNode } from 'react'
import { BidTag, Button, Card, Chip, Divider, MonoNumber, PhoneFrame, Timer } from './ui'
import './Styleguide.css'

const swatches = [
  { name: 'ground', var: '--ground', use: 'Work surfaces' },
  { name: 'card', var: '--card', use: 'Cards, table, bubbles' },
  { name: 'ink', var: '--ink', use: 'Text, stencil marks' },
  { name: 'muted', var: '--muted', use: 'Secondary text' },
  { name: 'sack', var: '--sack', use: 'Rail, chat wallpaper' },
  { name: 'sack-lt', var: '--sack-lt', use: 'Tags, table header' },
  { name: 'sack-deep', var: '--sack-deep', use: 'Rules and tag edges' },
  { name: 'onion', var: '--onion', use: 'Primary action, top bid' },
  { name: 'onion-tint', var: '--onion-tint', use: 'Farmer bubble, selection' },
  { name: 'live', var: '--live', use: 'Confirm, verified' },
  { name: 'amber', var: '--amber', use: 'Closing soon' },
  { name: 'alert', var: '--alert', use: 'Last minute, struck bids' },
]

const sections = [
  'colour',
  'type',
  'button',
  'chip',
  'card',
  'timer',
  'divider',
  'phone',
  'number',
  'stamp',
]

function Pair({ en, hi }: { en: ReactNode; hi: ReactNode }) {
  return (
    <div className="sg-pair">
      <div lang="en">{en}</div>
      <div lang="hi">{hi}</div>
    </div>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="sg-section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  )
}

export default function Styleguide() {
  const [pressed, setPressed] = useState(false)
  const [clicks, setClicks] = useState(0)
  const [stampKey, setStampKey] = useState(0)

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="sg-header">
        <h1>Moltol style guide</h1>
        <nav aria-label="Sections">
          <ul>
            {sections.map((s) => (
              <li key={s}>
                <a href={`#${s}`}>{s}</a>
              </li>
            ))}
            <li>
              <a href="/preview">Both screens</a>
            </li>
          </ul>
        </nav>
      </header>

      <main id="main" className="sg-main">
        <Section id="colour" title="Colour">
          <ul className="sg-swatches">
            {swatches.map((s) => (
              <li key={s.name}>
                <span
                  className="sg-swatch"
                  style={{ background: `var(${s.var})` }}
                  aria-hidden="true"
                />
                <strong>{s.name}</strong>
                <span className="sg-note">{s.use}</span>
              </li>
            ))}
          </ul>
          <p className="sg-note">
            Colour comes from the mandi sack: burlap, red-onion skin and stencil ink. Amber and
            alert appear only when time is running out.
          </p>
        </Section>

        <Section id="type" title="Type">
          <div className="sg-specimen">
            <span className="sg-stencil">LOT 0417</span>
            <span className="sg-figure">₹2,150</span>
          </div>
          <p className="sg-note">
            Big Shoulders Stencil for lot marks. Big Shoulders for prices and clocks. Hind for
            everything else, because its Latin and Devanagari are drawn together.
          </p>
          <Pair
            en={
              <>
                <h3>Onion lot, 20 quintal</h3>
                <p>Send one photo and a quantity. Buyers nearby bid for 20 minutes.</p>
              </>
            }
            hi={
              <>
                <h3>प्याज़ का लॉट, 20 क्विंटल</h3>
                <p>एक फ़ोटो और मात्रा भेजिए। आस-पास के खरीदार 20 मिनट तक बोली लगाएँगे।</p>
              </>
            }
          />
          <Pair
            en={
              <p className="sg-long">
                Payment is released at the hub when your onions are weighed in.
              </p>
            }
            hi={
              <p className="sg-long">
                आपका प्याज़ हब पर तौले जाने पर भुगतान जारी किया जाएगा। ऊँची बोली, कृपया, ज़्यादा कीमत, क्षेत्र,
                श्रेष्ठ।
              </p>
            }
          />
        </Section>

        <Section id="button" title="Button">
          <Pair
            en={
              <div className="sg-row">
                <Button variant="primary">Place bid</Button>
                <Button variant="confirm">Yes, sell</Button>
                <Button>See bids</Button>
                <Button disabled>Window closed</Button>
              </div>
            }
            hi={
              <div className="sg-row">
                <Button variant="primary">बोली लगाएँ</Button>
                <Button variant="confirm">हाँ, बेचें</Button>
                <Button>बोलियाँ देखें</Button>
                <Button disabled>बोली बंद</Button>
              </div>
            }
          />
          <h3>Sizes</h3>
          <div className="sg-row">
            <Button size="sm">Small</Button>
            <Button>Medium</Button>
            <Button size="lg" variant="primary">
              Large
            </Button>
          </div>
          <h3>Press state</h3>
          <div className="sg-row">
            <Button aria-pressed={pressed} onClick={() => setPressed((p) => !p)}>
              Toggle held state
            </Button>
            <Button variant="primary" onClick={() => setClicks((c) => c + 1)}>
              Press me
            </Button>
            <span className="sg-note" role="status">
              Pressed {clicks} times. Hover tints the button and press drops it flat.
            </span>
          </div>
        </Section>

        <Section id="chip" title="Chip">
          <Pair
            en={
              <div className="sg-row">
                <Chip>Hub: Nashik N-2</Chip>
                <Chip tone="verified">Verified</Chip>
                <Chip tone="top">Top bid</Chip>
                <Chip tone="grade">Indicative grade B</Chip>
                <Chip tone="closing">Closing soon</Chip>
              </div>
            }
            hi={
              <div className="sg-row">
                <Chip>हब: नासिक N-2</Chip>
                <Chip tone="verified">सत्यापित</Chip>
                <Chip tone="top">सबसे ऊँची बोली</Chip>
                <Chip tone="grade">अनुमानित ग्रेड B</Chip>
                <Chip tone="closing">जल्दी बंद होगा</Chip>
              </div>
            }
          />
        </Section>

        <Section id="card" title="Card and tag">
          <div className="sg-grid">
            <Card>
              <h3>Lot 20 quintal</h3>
              <p>Onion, red. Pickup within 48 hours.</p>
            </Card>
            <Card tone="sack">
              <h3>Burlap panel</h3>
              <p>For rails and wallpaper, never for long reading.</p>
            </Card>
            <Card flat>
              <h3>बोली की जानकारी</h3>
              <p lang="hi">खरीदार का नाम नहीं दिखता, केवल सत्यापन।</p>
            </Card>
          </div>
          <h3>Bid tag</h3>
          <div className="sg-grid">
            <BidTag lotId="LOT 0417" meta="Top bid · 10:14" top>
              <MonoNumber value={2150} prefix="₹" large demo />
            </BidTag>
            <BidTag lotId="LOT 0420" meta="No bids yet">
              <p className="sg-note">Waiting for the first buyer.</p>
            </BidTag>
          </div>
        </Section>

        <Section id="timer" title="Timer">
          <div className="sg-row sg-row--top">
            <Timer remaining={1200} />
            <Timer remaining={312} />
            <Timer remaining={45} />
            <Timer remaining={0} />
            <Timer remaining={780} label="बोली बंद होने में" closedLabel="बोली बंद" />
          </div>
        </Section>

        <Section id="divider" title="Divider">
          <Divider />
          <Divider rope />
          <Divider label="Today" />
          <Divider label="आज" />
        </Section>

        <Section id="phone" title="Phone frame">
          <div className="sg-row sg-row--top">
            <PhoneFrame title="Moltol" subtitle="Buyers are bidding on your lot">
              <p>Hello. Send a photo of your lot and the quantity.</p>
            </PhoneFrame>
            <PhoneFrame title="मोलतोल" subtitle="खरीदार बोली लगा रहे हैं">
              <p lang="hi">नमस्ते। अपने माल की फ़ोटो और मात्रा भेजिए।</p>
            </PhoneFrame>
          </div>
        </Section>

        <Section id="number" title="Figures">
          <div className="sg-row">
            <MonoNumber value={2150} prefix="₹" demo />
            <MonoNumber value={4300000} prefix="₹" large demo />
            <MonoNumber value={20} suffix=" quintal" />
            <MonoNumber value={1234567} prefix="₹" />
          </div>
        </Section>

        <Section id="stamp" title="Stamp">
          <p className="sg-note">
            A new top bid presses onto the tag. The bid it replaces is struck through. Reduced
            motion shows the result without the press.
          </p>
          <div className="sg-row">
            <span className="struck">
              <MonoNumber value={2100} prefix="₹" />
            </span>
            <span className="stamp" key={stampKey}>
              <MonoNumber value={2150} prefix="₹" large />
            </span>
            <Button onClick={() => setStampKey((k) => k + 1)}>Replay stamp</Button>
          </div>
        </Section>
      </main>
    </>
  )
}
