import { useCallback, useEffect, useRef, useState } from 'react'
import { BuyerPhone } from './channels/web/BuyerPhone'
import { ChatPhone, type ChatControl } from './channels/web/ChatPhone'
import { useDemoSession, useEngineNow, useSessionLot } from './channels/web/useSession'
import { Dashboard } from './dashboard/Dashboard'
import { DemoPanel } from './demo/DemoPanel'
import { Logo } from './ui'
import { runDemo, type DemoStep } from './demo/runner'
import { Flow } from './Flow'
import { t, type Lang } from './i18n'
import './Preview.css'

interface Props {
  /** Multiplies the chat's delays. 0 makes the bot answer at once (tests). */
  pace?: number
  /** Engine speed to start with */
  speed?: number
  /** Real ms between session ticks and between runner checks (tests) */
  tickMs?: number
  /** The right-hand side: a WhatsApp phone for the buyer, or the web dashboard */
  buyer?: 'phone' | 'dashboard'
}

/** Farmer chat and buyer dashboard side by side on one live lot, with a hidden demo panel. */
export default function Preview({ pace, speed, tickMs, buyer = 'phone' }: Props) {
  const session = useDemoSession({ speed, tickMs })
  const [lang, setLang] = useState<Lang>('en')
  const [resetKey, setResetKey] = useState(0)
  const [panel, setPanel] = useState(false)
  const [running, setRunning] = useState(false)
  const [steps, setSteps] = useState<DemoStep[]>([])
  const [speedNow, setSpeedNow] = useState(session.speed)
  const chat = useRef<ChatControl | null>(null)
  const abort = useRef<AbortController | null>(null)
  const lot = useSessionLot(session)
  useEngineNow(session)

  const stop = useCallback(() => {
    abort.current?.abort()
    abort.current = null
    setRunning(false)
  }, [])

  const reset = useCallback(() => {
    stop()
    session.reset()
    setSteps([])
    setResetKey((k) => k + 1)
  }, [session, stop])

  const run = useCallback(() => {
    // the reset remounts the chat; ignore the old one until the new one is up
    const old = chat.current
    reset()
    const ctl = new AbortController()
    abort.current = ctl
    setRunning(true)
    void runDemo({
      session,
      chat: () => (chat.current === old ? null : chat.current),
      signal: ctl.signal,
      log: (s) => setSteps((all) => [...all, s]),
      pollMs: tickMs,
    })
      .catch((e: unknown) => {
        if (!(e instanceof DOMException && e.name === 'AbortError')) throw e
      })
      .finally(() => {
        if (abort.current === ctl) {
          abort.current = null
          setRunning(false)
        }
      })
  }, [reset, session, tickMs])

  // D shows or hides the panel, unless the farmer is typing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'd' || e.ctrlKey || e.metaKey || e.altKey) return
      const el = e.target as HTMLElement
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return
      setPanel((v) => !v)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => () => abort.current?.abort(), [])

  // which of the deck's six steps the live lot is on
  const active = !lot
    ? 1
    : lot.status === 'open'
      ? lot.bids.length === 0
        ? 2
        : 3
      : lot.outcome === 'sold'
        ? 5
        : 3

  return (
    <main className="pv">
      <header className="pv__title">
        <Logo size={52} />
        <h1>Moltol</h1>
        <p>{t(lang, 'brand.tag')}</p>
      </header>
      <Flow lang={lang} active={active} builtUpTo={6} />
      <section aria-label="Farmer chat" className="pv__phone">
        <h2 className="pv__cap">{t(lang, 'view.farmer')}</h2>
        <ChatPhone
          key={resetKey}
          lang={lang}
          onLangChange={setLang}
          session={session}
          control={chat}
          pace={pace}
        />
      </section>
      {buyer === 'phone' ? (
        <section aria-label="Buyer chat" className="pv__phone">
          <h2 className="pv__cap">{t(lang, 'view.buyer')}</h2>
          <BuyerPhone
            key={resetKey}
            lang={lang}
            onLangChange={setLang}
            session={session}
            pace={pace}
          />
          <a className="pv__switch" href="/dashboard">
            {t(lang, 'view.openDashboard')}
          </a>
        </section>
      ) : (
        <section aria-label="Buyer dashboard" className="pv__dash">
          <h2 className="pv__cap">{t(lang, 'view.dashboard')}</h2>
          <Dashboard session={session} />
          <a className="pv__switch" href="/">
            {t(lang, 'view.openPhones')}
          </a>
        </section>
      )}
      {panel && (
        <DemoPanel
          running={running}
          steps={steps}
          speed={speedNow}
          lang={lang}
          onReset={reset}
          onRun={run}
          onStop={stop}
          onSpeed={(s) => {
            session.setSpeed(s)
            setSpeedNow(s)
          }}
          onLang={setLang}
          onHide={() => setPanel(false)}
        />
      )}
    </main>
  )
}
