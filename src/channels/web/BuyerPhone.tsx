import { useEffect, useRef, useState } from 'react'
import { DEFAULT_TERMS, DEMO_HUB, DEMO_MANDI, topBid, type Lot, type PayTerm } from '../../engine'
import { t, termText, type Lang } from '../../i18n'
import { PhoneFrame, formatInr } from '../../ui'
import { bidOffer } from '../../data/script'
import { CropPhoto } from './CropPhoto'
import { cropAltKey } from './intake'
import { YOU, type DemoSession } from './session'
import { useSessionLot } from './useSession'
import './chat.css'

type Step = 'idle' | 'terms' | 'credit'

interface Message {
  id: number
  from: 'bot' | 'user'
  at: number
  text: string
  crop?: Lot['crop']
}

interface Props {
  lang: Lang
  onLangChange: (lang: Lang) => void
  session: DemoSession
}

const LANG_OTHER: Record<Lang, Lang> = { hi: 'en', en: 'hi' }
const CREDIT_CHOICES: PayTerm[] = [
  { kind: 'days', n: 7 },
  { kind: 'days', n: 14 },
  { kind: 'days', n: 30 },
]

function clockTime(ms: number) {
  return new Date(ms).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
}

/** A buyer's WhatsApp: the lot alert arrives, a tap bids, the buyer picks when they pay. */
export function BuyerPhone({ lang, onLangChange, session }: Props) {
  const lot = useSessionLot(session)
  const [messages, setMessages] = useState<Message[]>([])
  const [step, setStep] = useState<Step>('idle')
  const [box] = useState(() => ({ nextId: 1, mine: new Set<string>() }))
  const lotId = useRef<string | null>(null)
  const seen = useRef(new Set<string>())
  const closedFor = useRef<string | null>(null)
  const log = useRef<HTMLDivElement>(null)
  const langRef = useRef(lang)
  useEffect(() => {
    langRef.current = lang
  })

  useEffect(() => {
    const sync = () => {
      const lot = session.getLot()
      if (!lot) return
      const l = langRef.current
      const out: Omit<Message, 'id'>[] = []
      const at = Date.now()
      const add = (m: Omit<Message, 'id' | 'at'>) => out.push({ ...m, at })

      if (lotId.current !== lot.id) {
        lotId.current = lot.id
        seen.current = new Set()
        closedFor.current = null
        add({
          from: 'bot',
          crop: lot.crop,
          text: [
            t(l, 'wa.alert', {
              crop: t(l, `crop.${lot.crop}`),
              qty: lot.quantityQuintal,
              grade: lot.grade.label,
              minutes: Math.round(lot.windowMs / 60_000),
            }),
            t(l, 'buyer.mandi', { amount: formatInr(DEMO_MANDI.pricePerQuintal[lot.crop]) }),
          ].join('\n'),
        })
      }

      let topBuyer: string | null = null
      let outbidAt: number | null = null
      let youLast: string | null = null
      for (const b of lot.bids) {
        if (seen.current.has(b.id)) {
          topBuyer = b.buyerId
          continue
        }
        seen.current.add(b.id)
        if (b.buyerId === YOU.id) {
          if (!box.mine.has(b.id)) {
            add({
              from: 'user',
              text: t(l, 'buyer.youBid', {
                amount: formatInr(b.amount),
                terms: termText(l, b.terms),
              }),
            })
          }
          youLast = b.id
          outbidAt = null
        } else if (topBuyer === YOU.id || outbidAt !== null) {
          outbidAt = b.amount
        }
        topBuyer = b.buyerId
      }
      const top = topBid(lot)
      if (youLast && top && top.id === youLast) {
        add({ from: 'bot', text: t(l, 'wa.bidTop', { amount: formatInr(top.amount) }) })
      } else if (outbidAt !== null && top) {
        add({ from: 'bot', text: t(l, 'wa.outbid', { amount: formatInr(top.amount) }) })
      }

      if (lot.status === 'closed' && closedFor.current !== lot.id) {
        closedFor.current = lot.id
        if (lot.sale && lot.sale.buyerId === YOU.id) {
          add({
            from: 'bot',
            text: t(l, 'wa.won', {
              crop: t(l, `crop.${lot.crop}`),
              qty: lot.quantityQuintal,
              amount: formatInr(lot.sale.amount),
              hub: DEMO_HUB.name,
            }),
          })
        } else if (lot.sale) {
          add({ from: 'bot', text: t(l, 'buyer.lost') })
        } else {
          add({ from: 'bot', text: t(l, 'wa.lotClosed') })
        }
      }

      if (out.length > 0) {
        setMessages((all) => [...all, ...out.map((m) => ({ ...m, id: box.nextId++ }))])
      }
    }
    queueMicrotask(sync)
    return session.subscribe(sync)
  }, [session, box])

  useEffect(() => {
    const el = log.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, step])

  const push = (m: Omit<Message, 'id' | 'at'>) =>
    setMessages((all) => [...all, { ...m, id: box.nextId++, at: Date.now() }])

  const open = lot?.status === 'open'
  const top = lot ? topBid(lot) : null
  const youTop = top?.buyerId === YOU.id
  const offer = lot ? bidOffer(lot, DEMO_MANDI.pricePerQuintal[lot.crop]) : 0

  const startBid = () => {
    push({ from: 'user', text: t(lang, 'wa.bidButton', { amount: formatInr(offer) }) })
    push({ from: 'bot', text: t(lang, 'buyer.payAsk') })
    setStep('terms')
  }

  const place = (terms: PayTerm) => {
    if (!lot) return
    const current = session.getLot()
    const amount = current ? bidOffer(current, DEMO_MANDI.pricePerQuintal[current.crop]) : offer
    const r = session.bid(YOU.id, amount, terms)
    setStep('idle')
    if (r.ok) {
      const placed = r.lot.bids[r.lot.bids.length - 1]
      box.mine.add(placed.id)
      push({
        from: 'user',
        text: t(lang, 'buyer.youBid', { amount: formatInr(amount), terms: termText(lang, terms) }),
      })
    } else {
      const now = session.getLot()
      const topNow = now ? topBid(now) : null
      push({
        from: 'bot',
        text: topNow
          ? t(lang, 'wa.stale', { amount: formatInr(topNow.amount) })
          : t(lang, 'wa.lotClosed'),
      })
    }
  }

  const chooseCredit = () => {
    push({ from: 'user', text: t(lang, 'term.credit') })
    push({ from: 'bot', text: t(lang, 'buyer.creditAsk') })
    setStep('credit')
  }

  const choices: { key: string; label: string; onClick: () => void }[] = []
  if (open && step === 'idle' && !youTop) {
    choices.push({
      key: 'bid',
      label: t(lang, 'wa.bidButton', { amount: formatInr(offer) }),
      onClick: startBid,
    })
  }
  if (open && step === 'terms') {
    choices.push(
      {
        key: 'today',
        label: termText(lang, { kind: 'today' }),
        onClick: () => place({ kind: 'today' }),
      },
      { key: 'weighin', label: termText(lang, DEFAULT_TERMS), onClick: () => place(DEFAULT_TERMS) },
      { key: 'credit', label: t(lang, 'buyer.creditMore'), onClick: chooseCredit },
    )
  }
  if (open && step === 'credit') {
    for (const c of CREDIT_CHOICES) {
      choices.push({
        key: `d${c.kind === 'days' ? c.n : 0}`,
        label: `⚠ ${termText(lang, c)}`,
        onClick: () => place(c),
      })
    }
  }

  return (
    <PhoneFrame bare className="phone--chat">
      <div className="wa" lang={lang}>
        <header className="wa__head">
          <span className="wa__avatar" aria-hidden="true">
            M
          </span>
          <div className="wa__who">
            <strong>{t(lang, 'buyer.name')}</strong>
            <span className="wa__status">{t(lang, 'chat.online')}</span>
          </div>
          <button
            type="button"
            className="wa__lang"
            onClick={() => onLangChange(LANG_OTHER[lang])}
            aria-label={t(lang, 'ui.switchLangLabel')}
          >
            <span lang={LANG_OTHER[lang]}>{t(lang, 'ui.switchLang')}</span>
          </button>
        </header>
        <div
          className="wa__log"
          ref={log}
          role="log"
          aria-live="polite"
          aria-relevant="additions"
          aria-label={t(lang, 'buyer.log')}
          tabIndex={0}
        >
          <div className="wa__day">
            <span>{t(lang, 'chat.today')}</span>
          </div>
          {messages.map((m) => (
            <div key={m.id} className={`wa__msg wa__msg--${m.from}`}>
              {m.crop && (
                <div className="wa__photo">
                  <CropPhoto crop={m.crop} alt={t(lang, cropAltKey(m.crop))} />
                </div>
              )}
              <p className="wa__text">{m.text}</p>
              <span className="wa__meta">{clockTime(m.at)}</span>
            </div>
          ))}
        </div>
        {choices.length > 0 && (
          <div className="wa__replies" role="group" aria-label={t(lang, 'ui.quickReplies')}>
            {choices.map((c) => (
              <button key={c.key} type="button" className="wa__reply" onClick={c.onClick}>
                {c.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </PhoneFrame>
  )
}
