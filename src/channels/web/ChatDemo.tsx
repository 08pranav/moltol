import { useState } from 'react'
import type { Lot } from '../../engine'
import type { Lang } from '../../i18n'
import { Button } from '../../ui'
import { ChatPhone } from './ChatPhone'
import { useDemoSession } from './useSession'

/** The chat on its own page. Phase 4 wires the opened lot to the buyer board. */
export default function ChatDemo() {
  const [lang, setLang] = useState<Lang>('hi')
  const [resetKey, setResetKey] = useState(0)
  const [lot, setLot] = useState<Lot | null>(null)
  const session = useDemoSession()

  return (
    <main className="chatdemo">
      <h1>Farmer chat</h1>
      <ChatPhone
        key={resetKey}
        lang={lang}
        onLangChange={setLang}
        onLotOpened={setLot}
        session={session}
      />
      <div className="chatdemo__tools">
        <Button
          size="sm"
          onClick={() => {
            setLot(null)
            session.reset()
            setResetKey((k) => k + 1)
          }}
        >
          {lang === 'hi' ? 'नए सिरे से शुरू करें' : 'Start over'}
        </Button>
        <span role="status" className="sg-note" data-testid="lot-status">
          {lot
            ? `${lot.id} open · ${lot.crop} · ${lot.quantityQuintal} quintal`
            : 'No lot posted yet'}
        </span>
      </div>
    </main>
  )
}
