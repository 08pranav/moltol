import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from 'react'
import {
  DEMO_HUB,
  DEMO_MANDI,
  farmerView,
  isCredit,
  settlement,
  vsMandi,
  type Crop,
  type FarmerBid,
  type Lot,
} from '../../engine'
import { nextLang, t, termText, type Lang, type MessageKey, type Vars } from '../../i18n'
import { PhoneFrame } from '../../ui'
import {
  START,
  handle,
  intro,
  type BotLine,
  type ConvState,
  type UserBody,
  type UserEvent,
} from './conversation'
import { CropPhoto } from './CropPhoto'
import { PHOTO_CHOICES, cropAltKey } from './intake'
import { DemoSession } from './session'
import { useEngineNow, useSessionLot } from './useSession'
import { Ticks, type TickStatus } from './Ticks'
import { formatInr } from '../../ui'
import { ChatHeader, ChatIntro, Composer, ReplyIcon, StatusBar } from './wa/chrome'
import './chat.css'

interface Message {
  id: number
  from: 'bot' | 'user'
  at: number
  bot?: BotLine
  user?: UserBody
  status?: TickStatus
  /** The hub weigh-in and payment card */
  settle?: boolean
}

interface Props {
  lang: Lang
  onLangChange: (lang: Lang) => void
  /** Called once when the lot is created and opened */
  onLotOpened?: (lot: Lot) => void
  /** Multiplies every delay. 0 makes the bot answer at once (tests). */
  pace?: number
  /** Wall time in ms, used for the time shown on each message */
  clock?: () => number
  /** The lot shared with the buyer dashboard. Without one the chat keeps its own. */
  session?: DemoSession
  /** Lets a scripted demo drive the chat the way a person would */
  control?: RefObject<ChatControl | null>
}

export interface ChatControl {
  /** True when the bot is done and the farmer can answer */
  ready: () => boolean
  photo: (crop: Crop) => void
  /** Types into the box one key at a time, then sends */
  type: (text: string, keyMs?: number) => Promise<void>
  yes: () => void
}

let tokenSeq = 0

function cropName(lang: Lang, crop: Crop) {
  return t(lang, `crop.${crop}` as MessageKey)
}

/** Turns a bot line into text. A `crop` value becomes the crop's name in the current language. */
function botText(lang: Lang, line: BotLine) {
  const vars: Vars = { ...line.vars }
  if (typeof vars.crop === 'string') vars.crop = cropName(lang, vars.crop as Crop)
  return t(lang, line.key, vars)
}

function clockTime(ms: number) {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function SaleCard({ lang, lot }: { lang: Lang; lot: Lot | null }) {
  if (!lot || !lot.sale) return null
  const mandi = vsMandi(lot.sale.amount, lot.crop, DEMO_MANDI)
  const pct = Math.abs(mandi.percent)
  const compare =
    mandi.delta === 0
      ? t(lang, 'card.same')
      : t(lang, mandi.delta > 0 ? 'card.above' : 'card.below', { pct })
  return (
    <div className="wa__card" data-testid="sale-card">
      <strong className="wa__card-title">{t(lang, 'card.title')}</strong>
      <dl>
        <dt>{t(lang, 'card.price')}</dt>
        <dd className="wa__card-num">₹{formatInr(lot.sale.amount)}</dd>
        <dt>{t(lang, 'card.terms')}</dt>
        <dd>{termText(lang, lot.sale.terms)}</dd>
        <dt>{t(lang, 'card.hub')}</dt>
        <dd>{DEMO_HUB.name}</dd>
        <dt>{t(lang, 'card.pickup')}</dt>
        <dd>{t(lang, 'card.slot')}</dd>
        <dt>{t(lang, 'card.mandi')}</dt>
        <dd>
          <span className="wa__card-num">₹{formatInr(mandi.reference)}</span>{' '}
          <span className="wa__card-demo">{t(lang, 'card.demo')}</span>
          <br />
          {compare}
        </dd>
      </dl>
      {lot.sale.terms.kind === 'weighin' && (
        <p className="wa__card-pay">{t(lang, 'card.payment')}</p>
      )}
    </div>
  )
}

function SettleCard({ lang, lot }: { lang: Lang; lot: Lot | null }) {
  const s = lot ? settlement(lot) : null
  if (!s) return null
  return (
    <div className="wa__card" data-testid="settle-card">
      <strong className="wa__card-title">{t(lang, 'settle.title')}</strong>
      <dl>
        <dt>{t(lang, 'settle.weighed')}</dt>
        <dd>{t(lang, 'settle.qty', { qty: s.weighedQuintal })}</dd>
        <dt>{t(lang, 'settle.grade')}</dt>
        <dd>{s.grade}</dd>
        <dt>{t(lang, 'settle.total')}</dt>
        <dd className="wa__card-num">₹{formatInr(s.total)}</dd>
      </dl>
      <p className="wa__card-pay">
        {s.paidAtWeighIn
          ? `✓ ${t(lang, 'settle.upiNow')}`
          : t(lang, 'settle.upiLater', { n: s.dueInDays })}
      </p>
      <p className="wa__card-demo">{t(lang, 'settle.sim')}</p>
    </div>
  )
}

function agoText(lang: Lang, nowMs: number, at: number) {
  const m = Math.floor(Math.max(0, nowMs - at) / 60_000)
  return m < 1 ? t(lang, 'bids.now') : t(lang, 'bids.minAgo', { m })
}

function BidRow({
  lang,
  bid,
  now,
  canSell,
  onSell,
}: {
  lang: Lang
  bid: FarmerBid
  now: number
  canSell: boolean
  onSell: (bidId: string) => void
}) {
  const [asking, setAsking] = useState(false)
  const credit = isCredit(bid.terms)
  const days = bid.terms.kind === 'days' ? bid.terms.n : 0
  return (
    <li className={`wa__bid${bid.isTop ? ' is-top' : ''}`} data-testid="bid-row">
      <div className="wa__bid-main">
        <span className="wa__bid-amount">₹{formatInr(bid.amount)}</span>
        <span className="wa__bid-total">
          {t(lang, 'bids.total', { total: formatInr(bid.total) })}
        </span>
      </div>
      <div className="wa__bid-tags">
        {bid.isTop && <span className="wa__tag wa__tag--top">{t(lang, 'bids.highest')}</span>}
        <span className={`wa__tag${credit ? ' wa__tag--credit' : ''}`}>
          {credit && <span aria-hidden="true">⚠ </span>}
          {credit && <span>{t(lang, 'term.credit')}: </span>}
          {termText(lang, bid.terms)}
        </span>
      </div>
      <div className="wa__bid-foot">
        <span className="wa__bid-who">
          {bid.alias} · {agoText(lang, now, bid.placedAt)}
        </span>
        {canSell && bid.canAccept && !asking && (
          <button
            type="button"
            className="wa__sell"
            onClick={() => (credit ? setAsking(true) : onSell(bid.bidId))}
          >
            {t(lang, 'bids.sell')}
          </button>
        )}
      </div>
      {asking && (
        <div className="wa__warn" role="alert">
          <p>{t(lang, 'bids.creditWarn', { n: days })}</p>
          <div className="wa__warn-actions">
            <button type="button" className="wa__sell" onClick={() => onSell(bid.bidId)}>
              {t(lang, 'bids.confirm')}
            </button>
            <button
              type="button"
              className="wa__sell wa__sell--ghost"
              onClick={() => setAsking(false)}
            >
              {t(lang, 'bids.back')}
            </button>
          </div>
        </div>
      )}
    </li>
  )
}

function LiveBid({
  lang,
  lot,
  session,
  canSell,
  onSell,
}: {
  lang: Lang
  lot: Lot | null
  session: DemoSession
  canSell: boolean
  onSell: (bidId: string) => void
}) {
  const view = lot ? farmerView(lot, session.buyers) : null
  const now = useEngineNow(session)
  const top = view?.topBid ?? null
  const closed = view !== null && view.status === 'closed'
  const below = lot !== null && top !== null && top < lot.reservePrice
  return (
    <div className="wa__live" data-testid="live-bid" aria-live="polite">
      <span className="wa__live-title">{t(lang, 'bid.title')}</span>
      {top === null ? (
        <span className="wa__live-none">{t(lang, 'bid.none')}</span>
      ) : (
        <>
          <span
            className="wa__live-amount"
            aria-label={t(lang, 'bid.sr', { amount: formatInr(top) })}
          >
            ₹{formatInr(top)}
          </span>
          <span className="wa__live-unit">{t(lang, 'bid.perQuintal')}</span>
          {view && view.topBuyerBadges.length > 0 && (
            <span className="wa__live-badge">{t(lang, 'bid.verified')}</span>
          )}
          {below && !closed && <span className="wa__live-note">{t(lang, 'bid.belowReserve')}</span>}
        </>
      )}
      {closed && (
        <span className="wa__live-state">
          {t(lang, view?.outcome === 'sold' ? 'bid.sold' : 'bid.closed')}
        </span>
      )}
      {view && view.bids.length > 0 && (
        <div className="wa__bids">
          <span className="wa__live-title">{t(lang, 'bids.title')}</span>
          <ul className="wa__bidlist" data-testid="bid-list">
            {view.bids.map((b) => (
              <BidRow
                key={b.bidId}
                lang={lang}
                bid={b}
                now={now}
                canSell={canSell && view.status === 'open'}
                onSell={onSell}
              />
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export function ChatPhone({
  lang,
  onLangChange,
  onLotOpened,
  pace = 1,
  clock = Date.now,
  session: shared,
  control,
}: Props) {
  const [own] = useState(() => shared ?? new DemoSession({ script: false }))
  const session = shared ?? own
  const lot = useSessionLot(session)
  const [messages, setMessages] = useState<Message[]>([])
  const [conv, setConv] = useState<ConvState>(START)
  const [typing, setTyping] = useState(false)
  const [busy, setBusy] = useState(true)
  const [draft, setDraft] = useState('')

  const nextId = useRef(1)
  const lotCount = useRef(1)
  const runToken = useRef(0)
  const timers = useRef<number[]>([])
  const interacted = useRef(false)
  const busyRef = useRef(true)
  const screen = useRef<HTMLDivElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const convRef = useRef(conv)
  const lotOpened = useRef(onLotOpened)
  useEffect(() => {
    convRef.current = conv
    lotOpened.current = onLotOpened
  })

  const sleep = useCallback(
    (ms: number) =>
      new Promise<void>((resolve) => {
        timers.current.push(window.setTimeout(resolve, ms * pace))
      }),
    [pace],
  )

  const push = useCallback((m: Omit<Message, 'id'>) => {
    const id = nextId.current++
    setMessages((all) => [...all, { ...m, id }])
    return id
  }, [])

  const say = useCallback(
    async (lines: BotLine[], token: number) => {
      setBusy(true)
      for (const line of lines) {
        setTyping(true)
        await sleep(500 + Math.min(line.key.length * 14, 700))
        if (token !== runToken.current) return
        setTyping(false)
        push({ from: 'bot', at: clock(), bot: line })
        await sleep(220)
        if (token !== runToken.current) return
      }
      setBusy(false)
    },
    [clock, push, sleep],
  )

  // greet once on mount; the parent remounts with a new key to start over
  useEffect(() => {
    const token = ++tokenSeq
    runToken.current = token
    const pending = timers.current
    void sleep(350).then(() => {
      if (token === runToken.current) void say(intro(), token)
    })
    return () => {
      runToken.current = 0
      pending.forEach(window.clearTimeout)
    }
  }, [say, sleep])

  const showReplies = !busy && !typing

  // sold: the hub weighs the lot and the buyer pays, a little after the sale card
  const soldId = lot?.outcome === 'sold' ? lot.id : null
  const settledFor = useRef<string | null>(null)
  useEffect(() => {
    if (!soldId || settledFor.current === soldId) return
    settledFor.current = soldId
    const timer = window.setTimeout(
      () => push({ from: 'bot', at: clock(), settle: true }),
      4000 * pace,
    )
    timers.current.push(timer)
  }, [soldId, push, clock, pace])

  // the window ended with nobody saying yes: tell the farmer
  const closedOutcome = lot?.status === 'closed' ? lot.outcome : null
  useEffect(() => {
    if (!closedOutcome || busy || convRef.current.step !== 'bidding') return
    const token = runToken.current
    void sleep(0).then(() => {
      if (token !== runToken.current || convRef.current.step !== 'bidding') return
      setConv((c) => ({ ...c, step: 'closed' }))
      void say([{ key: closedOutcome === 'no-bids' ? 'bot.noBidsClosed' : 'bot.expired' }], token)
    })
  }, [closedOutcome, busy, say, sleep])

  // keep the newest message in view, also when the reply buttons change the log's height
  const bidCount = lot?.bids.length ?? 0
  useEffect(() => {
    const el = log.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, typing, showReplies, conv.step, bidCount, lot?.status])

  // after the bot finishes, put the keyboard where the next answer goes
  useEffect(() => {
    if (busy || !interacted.current) return
    const target = screen.current?.querySelector<HTMLElement>('[data-autofocus]') ?? input.current
    target?.focus()
  }, [busy])

  const act = useCallback(
    (event: UserEvent) => {
      if (busy) return
      interacted.current = true
      busyRef.current = true
      const token = runToken.current
      const now = clock()
      const step = handle(convRef.current, event, {
        now: session.now(),
        lotId: `lot-${lotCount.current}`,
        lot: session.getLot(),
        hubName: DEMO_HUB.name,
      })
      const id = push({ from: 'user', at: now, user: step.user, status: 'sent' })
      setConv(step.state)
      setDraft('')
      setBusy(true)

      const mark = (status: TickStatus) =>
        setMessages((all) => all.map((m) => (m.id === id ? { ...m, status } : m)))
      void sleep(300).then(() => token === runToken.current && mark('delivered'))
      void sleep(800).then(() => token === runToken.current && mark('read'))

      if (step.lot) {
        lotCount.current += 1
        session.openLot(step.lot)
        lotOpened.current?.(step.lot)
      }
      if (step.update) session.adopt(step.update)
      void sleep(900).then(() => token === runToken.current && void say(step.bot, token))
    },
    [busy, clock, push, say, session, sleep],
  )

  const actRef = useRef(act)
  useEffect(() => {
    actRef.current = act
    busyRef.current = busy || typing
  })
  useImperativeHandle(
    control,
    () => ({
      ready: () => !busyRef.current,
      photo: (crop) => actRef.current({ type: 'photo', crop }),
      yes: () => actRef.current({ type: 'quick', id: 'yes' }),
      type: async (text, keyMs = 90) => {
        for (let i = 1; i <= text.length; i++) {
          setDraft(text.slice(0, i))
          await new Promise((r) => setTimeout(r, keyMs))
        }
        await new Promise((r) => setTimeout(r, 350))
        actRef.current({ type: 'text', text })
      },
    }),
    [],
  )

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (draft.trim() === '') return
    act({ type: 'text', text: draft })
  }

  const status = typing ? t(lang, 'chat.typing') : t(lang, 'chat.online')

  return (
    <PhoneFrame bare className="phone--chat">
      <div className="wa" lang={lang} ref={screen}>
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
          aria-label={t(lang, 'chat.log')}
          tabIndex={0}
        >
          <ChatIntro today={t(lang, 'chat.today')} notice={t(lang, 'chat.notice')} />
          {messages.map((m, i) => (
            <div
              key={m.id}
              className={`wa__msg wa__msg--${m.from}${i === 0 || messages[i - 1].from !== m.from ? ' wa__msg--first' : ''}`}
            >
              {m.bot && !m.bot.live && !m.bot.card && (
                <p className="wa__text">{botText(lang, m.bot)}</p>
              )}
              {m.bot?.live && (
                <LiveBid
                  lang={lang}
                  lot={lot}
                  session={session}
                  canSell={showReplies && conv.step === 'bidding'}
                  onSell={(bidId) => act({ type: 'accept', bidId })}
                />
              )}
              {m.bot?.card && <SaleCard lang={lang} lot={lot} />}
              {m.settle && <SettleCard lang={lang} lot={lot} />}
              {m.user?.kind === 'typed' && <p className="wa__text">{m.user.text}</p>}
              {m.user?.kind === 'quick' && <p className="wa__text">{t(lang, m.user.key)}</p>}
              {m.user?.kind === 'accept' && (
                <p className="wa__text">
                  {t(lang, 'ui.sellBid', { amount: formatInr(m.user.amount) })}
                </p>
              )}
              {m.user?.kind === 'photo' && (
                <div className="wa__photo">
                  <CropPhoto crop={m.user.crop} alt={t(lang, cropAltKey(m.user.crop))} />
                </div>
              )}
              <span className="wa__meta">
                {clockTime(m.at)}
                {m.from === 'user' && m.status && <Ticks status={m.status} lang={lang} />}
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
          {showReplies && (conv.step === 'confirm' || conv.step === 'bidding') && (
            <div className="wa__actions" role="group" aria-label={t(lang, 'ui.quickReplies')}>
              <button
                type="button"
                className="wa__reply"
                data-autofocus
                onClick={() => act({ type: 'quick', id: 'yes' })}
              >
                <ReplyIcon />
                {t(lang, 'ui.yes')}
              </button>
              <button
                type="button"
                className="wa__reply"
                onClick={() => act({ type: 'quick', id: 'wait' })}
              >
                <ReplyIcon />
                {t(lang, 'ui.wait')}
              </button>
            </div>
          )}
        </div>

        {showReplies && conv.step === 'photo' && (
          <div className="wa__replies" role="group" aria-label={t(lang, 'ui.photoChoices')}>
            {PHOTO_CHOICES.map((crop, i) => (
              <button
                key={crop}
                type="button"
                className="wa__reply wa__reply--photo"
                data-autofocus={i === 0 ? '' : undefined}
                onClick={() => act({ type: 'photo', crop })}
                aria-label={t(lang, 'ui.sendPhoto', { crop: cropName(lang, crop) })}
              >
                <span className="wa__thumb" aria-hidden="true">
                  <CropPhoto crop={crop} alt="" />
                </span>
                {cropName(lang, crop)}
              </button>
            ))}
          </div>
        )}
        <Composer
          draft={draft}
          onDraft={setDraft}
          onSubmit={submit}
          busy={busy}
          placeholder={t(lang, 'ui.placeholder')}
          sendLabel={t(lang, 'ui.send')}
          lang={lang}
          inputRef={input}
        />
      </div>
    </PhoneFrame>
  )
}
