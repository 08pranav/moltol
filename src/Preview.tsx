import { useCallback, useEffect, useRef, useState } from 'react'
import { BuyerPhone } from './channels/web/BuyerPhone'
import { ChatPhone, type ChatControl } from './channels/web/ChatPhone'
import { useDemoSession } from './channels/web/useSession'
import { Dashboard } from './dashboard/Dashboard'
import { DemoPanel } from './demo/DemoPanel'
import { runDemo, type DemoStep } from './demo/runner'
import type { Lang } from './i18n'
import './Preview.css'

interface Props {
  /** Multiplies the chat's delays. 0 makes the bot answer at once (tests). */
  pace?: number
  /** Engine speed to start with */
  speed?: number
  /** Real ms between session ticks and between runner checks (tests) */
  tickMs?: number
}

/** Farmer chat and buyer dashboard side by side on one live lot, with a hidden demo panel. */
export default function Preview({ pace, speed, tickMs }: Props) {
  const session = useDemoSession({ speed, tickMs })
  const [lang, setLang] = useState<Lang>('hi')
  const [resetKey, setResetKey] = useState(0)
  const [panel, setPanel] = useState(false)
  const [running, setRunning] = useState(false)
  const [steps, setSteps] = useState<DemoStep[]>([])
  const [speedNow, setSpeedNow] = useState(session.speed)
  const chat = useRef<ChatControl | null>(null)
  const abort = useRef<AbortController | null>(null)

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

  return (
    <main className="pv">
      <section aria-label="Farmer chat" className="pv__left">
        <ChatPhone
          key={resetKey}
          lang={lang}
          onLangChange={setLang}
          session={session}
          control={chat}
          pace={pace}
        />
      </section>
      <section aria-label="Buyer chat" className="pv__mid">
        <BuyerPhone key={resetKey} lang={lang} onLangChange={setLang} session={session} />
      </section>
      <section aria-label="Buyer dashboard" className="pv__right">
        <header className="pv__title">
          <h1>Moltol</h1>
          <h2>Buyer dashboard</h2>
        </header>
        <Dashboard session={session} />
      </section>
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
