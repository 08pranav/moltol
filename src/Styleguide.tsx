import { useState, type ReactNode } from 'react'
import { Button, Card, Chip, Divider, MonoNumber, PhoneFrame, Timer } from './ui'
import './Styleguide.css'

const swatches = [
  { name: 'bone', var: '--bone', use: 'Page background' },
  { name: 'surface', var: '--surface', use: 'Cards, inputs' },
  { name: 'ink', var: '--ink', use: 'Text, borders, shadows' },
  { name: 'muted', var: '--muted', use: 'Secondary text' },
  { name: 'line', var: '--line', use: 'Quiet dividers (not for text)' },
  { name: 'terracotta', var: '--terracotta', use: 'Timer bar, large fills' },
  { name: 'terracotta-deep', var: '--terracotta-deep', use: 'Primary button, timer text' },
  { name: 'cobalt', var: '--cobalt', use: 'Verified, links, focus' },
  { name: 'mustard', var: '--mustard', use: 'Top bid fill (ink text only)' },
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

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="sg-header">
        <h1>Moltol style guide</h1>
        <nav aria-label="Sections">
          <ul>
            {[
              'colour',
              'type',
              'button',
              'chip',
              'card',
              'timer',
              'divider',
              'phone',
              'number',
            ].map((s) => (
              <li key={s}>
                <a href={`#${s}`}>{s}</a>
              </li>
            ))}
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
            terracotta-deep is terracotta darkened so text on it clears 4.5:1. Mustard never carries
            light text.
          </p>
        </Section>

        <Section id="type" title="Type">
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
                <Button variant="primary">Sell at this price</Button>
                <Button>See bids</Button>
                <Button variant="verified">Verified buyer</Button>
                <Button disabled>Window closed</Button>
              </div>
            }
            hi={
              <div className="sg-row">
                <Button variant="primary">इस भाव पर बेचें</Button>
                <Button>बोलियाँ देखें</Button>
                <Button variant="verified">सत्यापित खरीदार</Button>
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
              Pressed {clicks} times. Hover lifts the button, press sinks it into its shadow.
            </span>
          </div>
        </Section>

        <Section id="chip" title="Chip">
          <Pair
            en={
              <div className="sg-row">
                <Chip>Hub: Lasalgaon</Chip>
                <Chip tone="verified">Verified</Chip>
                <Chip tone="top">Top bid</Chip>
                <Chip tone="grade">Indicative grade B</Chip>
              </div>
            }
            hi={
              <div className="sg-row">
                <Chip>हब: लासलगाँव</Chip>
                <Chip tone="verified">सत्यापित</Chip>
                <Chip tone="top">सबसे ऊँची बोली</Chip>
                <Chip tone="grade">अनुमानित ग्रेड B</Chip>
              </div>
            }
          />
        </Section>

        <Section id="card" title="Card">
          <div className="sg-grid">
            <Card>
              <h3>Lot 20 quintal</h3>
              <p>Onion, red. Pickup within 48 hours.</p>
            </Card>
            <Card tone="top">
              <h3>Top bid</h3>
              <p>
                <MonoNumber value={2150} prefix="₹" suffix=" / quintal" demo />
              </p>
            </Card>
            <Card flat>
              <h3>बोली की जानकारी</h3>
              <p lang="hi">खरीदार का नाम नहीं दिखता, केवल सत्यापन।</p>
            </Card>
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
          <Divider soft />
          <Divider label="Today" />
          <Divider label="आज" />
        </Section>

        <Section id="phone" title="Phone frame">
          <div className="sg-row sg-row--top">
            <PhoneFrame title="Moltol">
              <p>Hello. Send a photo of your lot and the quantity.</p>
            </PhoneFrame>
            <PhoneFrame title="मोलतोल">
              <p lang="hi">नमस्ते। अपने माल की फ़ोटो और मात्रा भेजिए।</p>
            </PhoneFrame>
          </div>
        </Section>

        <Section id="number" title="Mono number">
          <div className="sg-row">
            <MonoNumber value={2150} prefix="₹" demo />
            <MonoNumber value={4300000} prefix="₹" large demo />
            <MonoNumber value={20} suffix=" quintal" />
            <MonoNumber value={1234567} prefix="₹" />
          </div>
        </Section>
      </main>
    </>
  )
}
