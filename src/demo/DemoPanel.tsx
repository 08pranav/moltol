import { DEMO_SPEED } from '../channels/web/session'
import { LANGS, type Lang } from '../i18n'
import { Button } from '../ui'
import type { DemoStep } from './runner'

const STEP_LABEL: Record<DemoStep, string> = {
  photo: 'Farmer sends a photo',
  quantity: 'Farmer types the quantity',
  post: 'Farmer posts the lot',
  'buyers-bid': 'Buyers are bidding',
  'you-bid': 'Dashboard buyer bids',
  'farmer-yes': 'Farmer says yes',
  sold: 'Sold',
}

interface Props {
  running: boolean
  steps: DemoStep[]
  speed: number
  lang: Lang
  onReset: () => void
  onRun: () => void
  onStop: () => void
  onSpeed: (speed: number) => void
  onLang: (lang: Lang) => void
  onHide: () => void
}

const LANG_NAME: Record<Lang, string> = { mr: 'मराठी', hi: 'हिंदी', en: 'English' }

const SPEEDS = [1, 5, DEMO_SPEED, 30, 60]

export function DemoPanel(p: Props) {
  const options = SPEEDS.includes(p.speed) ? SPEEDS : [...SPEEDS, p.speed].sort((a, b) => a - b)
  const last = p.steps[p.steps.length - 1]
  return (
    <aside className="demopanel" aria-label="Demo controls">
      <div className="demopanel__row">
        <strong>Demo controls</strong>
        <button type="button" className="demopanel__x" onClick={p.onHide}>
          Hide for recording
        </button>
      </div>
      <div className="demopanel__row">
        <Button size="sm" onClick={p.onReset}>
          Reset
        </Button>
        {p.running ? (
          <Button size="sm" onClick={p.onStop}>
            Stop
          </Button>
        ) : (
          <Button size="sm" variant="primary" onClick={p.onRun}>
            Run scripted demo
          </Button>
        )}
      </div>
      <label className="demopanel__row">
        Speed
        <select value={p.speed} onChange={(e) => p.onSpeed(Number(e.target.value))}>
          {options.map((s) => (
            <option key={s} value={s}>
              {s === DEMO_SPEED ? `${s.toFixed(1)}× (20 min in 90 s)` : `${s}×`}
            </option>
          ))}
        </select>
      </label>
      <div className="demopanel__row" role="group" aria-label="Chat language">
        <span>Chat language</span>
        {LANGS.map((l) => (
          <button
            key={l}
            type="button"
            className="demopanel__lang"
            aria-pressed={p.lang === l}
            onClick={() => p.onLang(l)}
          >
            {LANG_NAME[l]}
          </button>
        ))}
      </div>
      <p
        className="demopanel__log"
        role="status"
        data-testid="demo-log"
        data-steps={p.steps.join(',')}
      >
        {p.running && last ? STEP_LABEL[last] : last === 'sold' ? 'Done' : 'Ready'}
      </p>
      <p className="demopanel__hint">Press D to show or hide this panel.</p>
    </aside>
  )
}
