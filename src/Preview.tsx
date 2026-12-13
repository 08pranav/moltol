import { useState } from 'react'
import { Button } from './ui'
import { ChatPhone } from './channels/web/ChatPhone'
import { useDemoSession } from './channels/web/useSession'
import { Dashboard } from './dashboard/Dashboard'
import type { Lang } from './i18n'
import './Preview.css'

/** Farmer chat and buyer dashboard side by side, on one live lot. */
export default function Preview() {
  const session = useDemoSession()
  const [lang, setLang] = useState<Lang>('hi')
  const [resetKey, setResetKey] = useState(0)

  return (
    <main className="pv">
      <section aria-label="Farmer chat" className="pv__left">
        <ChatPhone key={resetKey} lang={lang} onLangChange={setLang} session={session} />
      </section>
      <section aria-label="Buyer dashboard" className="pv__right">
        <header className="pv__head">
          <h1>Buyer dashboard</h1>
          <Button
            size="sm"
            onClick={() => {
              session.reset()
              setResetKey((k) => k + 1)
            }}
          >
            Start over
          </Button>
        </header>
        <Dashboard session={session} />
      </section>
    </main>
  )
}
