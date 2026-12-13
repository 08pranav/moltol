import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  DEFAULT_TERMS,
  DEMO_MANDI,
  TERM_OPTIONS,
  isCredit,
  settlement,
  termKey,
  topBid,
  type Crop,
  type PayTerm,
} from '../../engine'
import { nextLang, t, termText, type Lang, type MessageKey, type Vars } from '../../i18n'
import { PhoneFrame, formatInr } from '../../ui'
import { bidOffer } from '../../data/script'
import { CropPhoto } from './CropPhoto'
import { YOU, type DemoSession } from './session'
import { useSessionLot } from './useSession'
import { Ticks } from './Ticks'
import { ChatHeader, ChatIntro, Composer, ReplyIcon, StatusBar } from './wa/chrome'
import './chat.css'

interface Body {
  key: MessageKey
  vars?: Vars
  term?: PayTerm
}

interface Msg {
  id: number
  from: 'bot' | 'user'
  at: number
  body: Body
  /** A lot card: the photo goes on top of the text */
  card?: Crop
  /** Carries the "Choose payment" button */
  ask?: boolean
}

interface Props {
  lang: Lang
  onLangChange: (lang: Lang) => void
  session: DemoSession
  /** Multiplies every delay. 0 answers at once (tests). */
  pace?: number
  clock?: () => number
}

const clockTime = (ms: number) => {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function bodyText(lang: Lang, b: Body) {
  const vars: Vars = { ...b.vars }
  if (typeof vars.crop === 'string') vars.crop = t(lang, `crop.${vars.crop}` as MessageKey)
  const text = t(lang, b.key, vars)
  return b.term ? `${text} · ${termText(lang, b.term)}` : text
}

const BID = /^\s*(?:bid\s*)?₹?\s*(\d{3,6})\s*$/i

/** The buyer's side: the same lot, seen as a WhatsApp chat. Bids go through the shared session. */
export function BuyerPhone({ lang, onLangChange, session, pace = 1, clock = Date.now }: Props) {
  const lot = useSessionLot(session)
  const [messages, setMessages] = useState<Msg[]>([])
  const [sheet, setSheet] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [draft, setDraft] = useState('')
  const [typing, setTyping] = useState(false)
  const [alertId, setAlertId] = useState<string | null>(null)

  const nextId = useRef(1)
  const timers = useRef<number[]>([])
  const alerted = useRef<string | null>(null)
  const closedFor = useRef<string | null>(null)
  const wasTop = useRef(false)
  const log = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  const later = useCallback(
    (ms: number, fn: () => void) => {
      timers.current.push(window.setTimeout(fn, ms * pace))
    },
    [pace],
  )
  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(window.clearTimeout)
  }, [])

  const push = useCallback(
    (m: Omit<Msg, 'id' | 'at'>) => {
      const id = nextId.current++
      setMessages((all) => [...all, { ...m, id, at: clock() }])
    },
    [clock],
  )

  /** The bot answers after a short "typing" moment. */
  const reply = useCallback(
    (m: Omit<Msg, 'id' | 'at' | 'from'>, delay = 700) => {
      later(0, () => setTyping(true))
      later(delay, () => {
        setTyping(false)
        push({ ...m, from: 'bot' })
      })
    },
    [later, push],
  )

  useEffect(() => {
    later(350, () => push({ from: 'bot', body: { key: 'buyer.intro' } }))
  }, [later, push])

  const top = lot ? topBid(lot) : null
  const youTop = top?.buyerId === YOU.id
  const open = lot?.status === 'open'
  const mandi = lot ? DEMO_MANDI.pricePerQuintal[lot.crop] : 0
  const offer = lot ? bidOffer(lot, mandi) : 0

  // a new lot opens: the alert arrives
  useEffect(() => {
    if (!lot || lot.status !== 'open' || alerted.current === lot.id) return
    alerted.current = lot.id
    closedFor.current = null
    wasTop.current = false
    const id = lot.id
    later(0, () => {
      setDismissed(false)
      setAlertId(id)
    })
    reply(
      {
        card: lot.crop,
        body: {
          key: 'wa.alert',
          vars: {
            crop: lot.crop,
            qty: lot.quantityQuintal,
            grade: lot.grade.label,
            minutes: Math.round(lot.windowMs / 60_000),
          },
        },
      },
      1100,
    )
  }, [lot, reply, later])

  // someone beat the buyer's bid
  const topAmount = top?.amount ?? 0
  useEffect(() => {
    if (!lot || lot.status !== 'open') return
    if (wasTop.current && !youTop && top) {
      later(0, () => setDismissed(false))
      reply({ body: { key: 'wa.outbid', vars: { amount: formatInr(topAmount) } } }, 500)
    }
    wasTop.current = youTop
  }, [lot, top, topAmount, youTop, reply, later])

  // the window ended
  useEffect(() => {
    if (!lot || lot.status !== 'closed' || closedFor.current === lot.id) return
    closedFor.current = lot.id
    if (lot.outcome === 'sold' && lot.sale && lot.sale.buyerId === YOU.id) {
      reply(
        {
          body: {
            key: 'wa.won',
            vars: {
              crop: lot.crop,
              qty: lot.quantityQuintal,
              amount: formatInr(lot.sale.amount),
              hub: 'Demo Hub N-2',
            },
          },
        },
        600,
      )
    } else {
      reply({ body: { key: 'wa.lotClosed' } }, 600)
    }
  }, [lot, reply])

  // the hub weighed the lot we won: the UPI request arrives
  const settledFor = useRef<string | null>(null)
  useEffect(() => {
    if (!lot || lot.sale?.buyerId !== YOU.id || settledFor.current === lot.id) return
    const s = settlement(lot)
    if (!s) return
    settledFor.current = lot.id
    reply(
      {
        body: {
          key: 'settle.buyer',
          vars: { qty: s.weighedQuintal, grade: s.grade, total: formatInr(s.total) },
        },
      },
      4000,
    )
  }, [lot, reply])

  useEffect(() => {
    const el = log.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, typing, open, youTop, dismissed, sheet])

  const place = useCallback(
    (amount: number, term: PayTerm) => {
      push({
        from: 'user',
        body: { key: 'buyer.bidSent', vars: { amount: formatInr(amount) }, term },
      })
      const r = session.bid(YOU.id, amount, term)
      if (r.ok) {
        wasTop.current = true
        reply({ body: { key: 'wa.bidTop', vars: { amount: formatInr(amount) } } })
      } else if (r.reason === 'bid-too-low') {
        const now = r.lot ? topBid(r.lot) : null
        reply({ body: { key: 'wa.stale', vars: { amount: formatInr(now?.amount ?? amount) } } })
      } else if (r.reason === 'already-top-bidder') {
        reply({ body: { key: 'wa.bidTop', vars: { amount: formatInr(amount) } } })
      } else {
        reply({ body: { key: 'wa.lotClosed' } })
      }
    },
    [push, reply, session],
  )

  const choose = (term: PayTerm) => {
    setSheet(false)
    place(offer, term)
  }

  const notNow = () => {
    setDismissed(true)
    push({ from: 'user', body: { key: 'buyer.notNow' } })
    reply({ body: { key: 'buyer.noted' } })
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const text = draft.trim()
    if (text === '') return
    setDraft('')
    const m = BID.exec(text)
    if (m && open) {
      place(Number(m[1]), DEFAULT_TERMS)
    } else {
      setMessages((all) => [
        ...all,
        {
          id: nextId.current++,
          at: clock(),
          from: 'user',
          body: { key: 'buyer.hint' },
          ask: false,
        },
      ])
    }
  }

  const showActions = open && !youTop && !dismissed && !typing && alertId === lot?.id
  const status = typing ? t(lang, 'chat.typing') : t(lang, 'chat.online')

  return (
    <PhoneFrame bare className="phone--chat">
      <div className="wa" lang={lang}>
        <StatusBar time={clockTime(clock())} />
        <ChatHeader
          name={t(lang, 'chat.name')}
          status={status}
          verifiedLabel={t(lang, 'chat.verified')}
          langLabel={t(lang, 'ui.switchLangLabel')}
          langName={t(lang, 'ui.switchLang')}
          langCode={nextLang(lang)}
          onLang={() => onLangChange(nextLang(lang))}
        />
        <div
          className="wa__log"
          ref={log}
          role="log"
          aria-live="polite"
          aria-relevant="additions"
          aria-label={t(lang, 'buyer.log')}
          tabIndex={0}
        >
          <ChatIntro today={t(lang, 'chat.today')} notice={t(lang, 'chat.notice')} />
          {messages.map((m, i) => (
            <div
              key={m.id}
              className={`wa__msg wa__msg--${m.from}${i === 0 || messages[i - 1].from !== m.from ? ' wa__msg--first' : ''}${m.card ? ' wa__msg--card' : ''}`}
            >
              {m.card && (
                <div className="wa__lotphoto">
                  <CropPhoto crop={m.card} alt={t(lang, `crop.${m.card}` as MessageKey)} />
                </div>
              )}
              <p className="wa__text">{bodyText(lang, m.body)}</p>
              <span className="wa__meta">
                {clockTime(m.at)}
                {m.from === 'user' && <Ticks status="read" lang={lang} />}
              </span>
            </div>
          ))}
          {typing && (
            <div className="wa__msg wa__msg--bot wa__msg--typing">
              <span className="wa__dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="wa-sr">{t(lang, 'chat.typing')}</span>
            </div>
          )}
          {showActions && (
            <div className="wa__actions" role="group" aria-label={t(lang, 'ui.quickReplies')}>
              <button
                type="button"
                className="wa__reply"
                data-testid="buyer-bid"
                onClick={() => setSheet(true)}
              >
                <ReplyIcon />
                {t(lang, 'wa.bidButton', { amount: formatInr(offer) })}
              </button>
              <button type="button" className="wa__reply" onClick={notNow}>
                <ReplyIcon />
                {t(lang, 'buyer.notNow')}
              </button>
            </div>
          )}
        </div>

        {sheet && (
          <div className="wa__scrim">
            <div
              className="wa__sheet"
              role="dialog"
              aria-modal="true"
              aria-label={t(lang, 'buyer.sheet')}
            >
              <h3>{t(lang, 'buyer.pick')}</h3>
              <ul>
                {TERM_OPTIONS.map((o, i) => (
                  <li key={termKey(o)}>
                    <button
                      type="button"
                      className={`wa__option${isCredit(o) ? ' is-credit' : ''}`}
                      data-autofocus={i === 0 ? '' : undefined}
                      onClick={() => choose(o)}
                    >
                      <span>
                        {isCredit(o) && <span aria-hidden="true">⚠ </span>}
                        {termText(lang, o)}
                      </span>
                      {isCredit(o) && <em>{t(lang, 'term.credit')}</em>}
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className="wa__cancel" onClick={() => setSheet(false)}>
                {t(lang, 'buyer.cancel')}
              </button>
            </div>
          </div>
        )}

        <Composer
          draft={draft}
          onDraft={setDraft}
          onSubmit={submit}
          busy={false}
          placeholder={t(lang, 'ui.placeholder')}
          sendLabel={t(lang, 'ui.send')}
          lang={lang}
          inputRef={input}
        />
      </div>
    </PhoneFrame>
  )
}
