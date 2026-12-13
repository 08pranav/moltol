import { DEMO_MANDI, farmerView, placeBid, tick, topBid, type Crop, type Lot } from '../../engine'
import { bidOffer } from '../../data/script'
import { t, type Lang, type MessageKey, type Vars } from '../../i18n'
import {
  START,
  handle,
  intro,
  type BotLine,
  type ConvState,
  type UserEvent,
} from '../web/conversation'
import { PHOTO_CHOICES } from '../web/intake'
import type { WaConfig } from './config'
import { sha256Hex } from './crypto'
import type { Messenger, ReplyButton } from './graph'
import type { Inbound } from './inbound'
import { maskPhone } from './mask'
import type { Store } from './store'

interface User {
  phone: string
  buyerId: string
  lang: Lang
  conv: ConvState
  /** Media id of the farmer's photo, waiting for the crop answer */
  pendingPhoto: string | null
  lotId: string | null
  subs: Crop[]
  lastAlert: string | null
}

/** A lot plus who is behind it. Phone numbers stay here and never reach the engine. */
interface LotRec {
  lot: Lot
  farmer: string
  mediaId: string
  phones: Record<string, string>
}

export interface Deps {
  store: Store
  msg: Messenger
  cfg: WaConfig
  /** Real time in ms */
  now: () => number
  log?: (line: string) => void
  /** How long a call waits for a busy lock. Tests shorten it. */
  lock?: { tries: number; waitMs: number }
}

/** Messages to send once a lock has been released */
type Notify = () => Promise<void>

const CROPS = new Set<string>(PHOTO_CHOICES)
const SEEN_TTL = 7 * 24 * 3600
/** A lock lives at most this long, so a crashed call cannot block a lot for good */
const LOCK_TTL = 30
const LOCK_TRIES = 120
const LOCK_WAIT_MS = 25
/** Typed bids above this many times the mandi price are refused */
const MAX_BID_TIMES_MANDI = 3
const inr = (n: number) => n.toLocaleString('en-IN')

function cropName(lang: Lang, crop: Crop) {
  return t(lang, `crop.${crop}` as MessageKey)
}

function lineText(lang: Lang, line: BotLine, lot: Lot | null, hub: string): string {
  if (line.live) {
    const top = lot ? topBid(lot) : null
    return top ? t(lang, 'bid.sr', { amount: inr(top.amount) }) : t(lang, 'bid.none')
  }
  if (line.card && lot?.sale) {
    const mandi = DEMO_MANDI.pricePerQuintal[lot.crop]
    const pct = Math.round(((lot.sale.amount - mandi) / mandi) * 1000) / 10
    const cmp =
      pct === 0
        ? t(lang, 'card.same')
        : t(lang, pct > 0 ? 'card.above' : 'card.below', { pct: Math.abs(pct) })
    return [
      t(lang, 'card.title'),
      `${t(lang, 'card.price')}: ₹${inr(lot.sale.amount)}`,
      `${t(lang, 'card.hub')}: ${hub}`,
      `${t(lang, 'card.pickup')}: ${t(lang, 'card.slot')}`,
      `${t(lang, 'card.mandi')}: ₹${inr(mandi)} ${t(lang, 'card.demo')}`,
      cmp,
      t(lang, 'card.payment'),
    ].join('\n')
  }
  const vars: Vars = { ...line.vars }
  if (typeof vars.crop === 'string') vars.crop = cropName(lang, vars.crop as Crop)
  return t(lang, line.key, vars)
}

/** The WhatsApp channel. It drives the same engine and the same conversation as the web chat. */
export class WhatsAppBot {
  private d: Deps
  constructor(deps: Deps) {
    this.d = deps
  }

  private log(line: string) {
    this.d.log?.(line)
  }

  // storage

  private async user(phone: string): Promise<{ user: User; isNew: boolean }> {
    const found = await this.d.store.get<User>(`user:${phone}`)
    if (found) return { user: found, isNew: false }
    const buyerId = `wa-${(await sha256Hex(phone)).slice(0, 8)}`
    return {
      user: {
        phone,
        buyerId,
        lang: 'hi',
        conv: START,
        pendingPhoto: null,
        lotId: null,
        subs: [],
        lastAlert: null,
      },
      isNew: true,
    }
  }
  private saveUser(u: User) {
    return this.d.store.set(`user:${u.phone}`, u)
  }
  private getLot(id: string) {
    return this.d.store.get<LotRec>(`lot:${id}`)
  }
  private saveLot(id: string, rec: LotRec) {
    return this.d.store.set(`lot:${id}`, rec)
  }
  private async openList() {
    return (await this.d.store.get<string[]>('lots:open')) ?? []
  }

  /**
   * Runs one change to shared state at a time. Webhook calls can overlap, and two bids
   * read-modify-writing the same lot would lose one of them. The lock holds a random token,
   * so a call whose lock expired can never release a lock that now belongs to someone else.
   * Keep slow work (sending messages) outside `work`: the lock only covers reading and saving.
   */
  private async locked<T>(name: string, work: () => Promise<T>): Promise<T> {
    const key = `lock:${name}`
    const token = crypto.randomUUID()
    let tries = 0
    const maxTries = this.d.lock?.tries ?? LOCK_TRIES
    const waitMs = this.d.lock?.waitMs ?? LOCK_WAIT_MS
    while (!(await this.d.store.setNx(key, token, LOCK_TTL))) {
      if (++tries > maxTries) throw new Error(`could not lock ${name}`)
      await new Promise((r) => setTimeout(r, waitMs))
    }
    try {
      return await work()
    } finally {
      await this.d.store.delIfEquals(key, token)
    }
  }

  /** Like `locked`, but gives up at once when someone else holds the lock. */
  private async tryLocked<T>(name: string, work: () => Promise<T>): Promise<T | undefined> {
    const key = `lock:${name}`
    const token = crypto.randomUUID()
    if (!(await this.d.store.setNx(key, token, LOCK_TTL))) return undefined
    try {
      return await work()
    } finally {
      await this.d.store.delIfEquals(key, token)
    }
  }

  private addOpen(id: string) {
    return this.locked('open', async () => {
      const list = await this.openList()
      if (!list.includes(id)) await this.d.store.set('lots:open', [...list, id])
    })
  }

  // sending. A failed send is logged and never stops the rest of the flow.

  private async text(to: string, body: string) {
    try {
      await this.d.msg.text(to, body)
    } catch (e) {
      this.log(`send to ${maskPhone(to)} failed: ${(e as Error).message}`)
    }
  }
  private async buttons(to: string, body: string, buttons: ReplyButton[], image?: string) {
    try {
      await this.d.msg.buttons(to, body, buttons, image)
    } catch (e) {
      this.log(`send to ${maskPhone(to)} failed: ${(e as Error).message}`)
    }
  }
  private yesWait(lang: Lang): ReplyButton[] {
    return [
      { id: 'yes', title: t(lang, 'ui.yes') },
      { id: 'wait', title: t(lang, 'ui.wait') },
    ]
  }
  private bidButton(lang: Lang, lot: Lot): ReplyButton {
    const amount = bidOffer(lot, DEMO_MANDI.pricePerQuintal[lot.crop])
    return { id: `bid:${lot.id}`, title: t(lang, 'wa.bidButton', { amount: inr(amount) }) }
  }

  // entry point

  async handle(m: Inbound): Promise<void> {
    if (!this.d.cfg.allowed.has(m.from)) {
      this.log(`ignored message from ${maskPhone(m.from)} (not on the allowlist)`)
      return
    }
    // Meta retries failed deliveries, so the same message can arrive twice
    if (!(await this.d.store.setNx(`seen:${m.id}`, true, SEEN_TTL))) return

    try {
      const now = this.d.now()
      await this.sweep(now)
      const { user, isNew } = await this.user(m.from)
      try {
        await this.route(user, isNew, m, now)
      } finally {
        await this.saveUser(user)
      }
    } catch (e) {
      // not handled: forget the id so a redelivery is not mistaken for a duplicate
      await this.d.store.del(`seen:${m.id}`)
      throw e
    }
  }

  private async route(user: User, isNew: boolean, m: Inbound, now: number) {
    const word = (m.text ?? '').trim()
    const upper = word.toUpperCase()

    if (m.kind === 'text') {
      if (/^(ENGLISH|ENG)$/.test(upper)) return this.setLang(user, 'en')
      if (/^(HINDI)$/.test(upper) || word === 'हिंदी') return this.setLang(user, 'hi')
      const join = upper.match(/^JOIN(?:\s+(\w+))?$/)
      if (join) return this.join(user, isNew, join[1]?.toLowerCase())
      if (upper === 'STOP') return this.stop(user)
      const bid = upper.match(/^BID\s+(\d{1,7})$/)
      if (bid) return this.buyerBid(user, this.latestLotFor(user), Number(bid[1]), now)
    }

    if (m.kind === 'button') {
      const id = m.buttonId ?? ''
      if (id.startsWith('bid:')) return this.buyerBid(user, id.slice(4), undefined, now)
      if (id.startsWith('crop:')) {
        const crop = id.slice(5)
        if (!CROPS.has(crop)) return
        return this.farmerStep(user, { type: 'photo', crop: crop as Crop }, now)
      }
      if (id === 'yes' || id === 'wait') return this.farmerStep(user, { type: 'quick', id }, now)
      return
    }

    if (m.kind === 'image') return this.photo(user, m.mediaId as string)

    // plain text from a farmer; a brand-new number gets the greeting first
    if (isNew) return this.say(user, intro(), null)
    return this.farmerStep(user, { type: 'text', text: word }, now)
  }

  // language, buyers

  private async setLang(user: User, lang: Lang) {
    user.lang = lang
    await this.text(user.phone, t(lang, 'chat.online'))
  }

  private async join(user: User, isNew: boolean, what: string | undefined) {
    if (isNew) user.lang = 'en'
    const crops =
      what === 'all' ? [...PHOTO_CHOICES] : what && CROPS.has(what) ? [what as Crop] : []
    if (crops.length === 0) return this.text(user.phone, t(user.lang, 'wa.help'))
    for (const crop of crops) {
      if (!user.subs.includes(crop)) user.subs.push(crop)
      const list = (await this.d.store.get<string[]>(`subs:${crop}`)) ?? []
      if (!list.includes(user.phone)) await this.d.store.set(`subs:${crop}`, [...list, user.phone])
    }
    const names = crops.map((c) => cropName(user.lang, c)).join(', ')
    await this.text(user.phone, t(user.lang, 'wa.joined', { crop: names }))
  }

  private async stop(user: User) {
    for (const crop of user.subs) {
      const list = (await this.d.store.get<string[]>(`subs:${crop}`)) ?? []
      await this.d.store.set(
        `subs:${crop}`,
        list.filter((p) => p !== user.phone),
      )
    }
    user.subs = []
    await this.text(user.phone, t(user.lang, 'wa.left'))
  }

  private latestLotFor(user: User): string {
    return user.lastAlert ?? ''
  }

  // farmer

  private async photo(user: User, mediaId: string) {
    if (user.conv.step === 'sold' || user.conv.step === 'closed') {
      user.conv = START
      user.lotId = null
    }
    if (user.conv.step === 'bidding') return this.say(user, [{ key: 'bot.alreadyPosted' }], null)
    try {
      // fetch the photo now: the link expires within minutes
      const file = await this.d.msg.downloadMedia(mediaId)
      user.pendingPhoto = await this.d.msg.uploadMedia(file.bytes, file.mime)
    } catch (e) {
      this.log(`photo from ${maskPhone(user.phone)} failed: ${(e as Error).message}`)
      return this.say(user, [{ key: 'bot.error' }], null)
    }
    user.conv = START
    await this.buttons(
      user.phone,
      t(user.lang, 'wa.askCrop'),
      PHOTO_CHOICES.map((c) => ({ id: `crop:${c}`, title: cropName(user.lang, c) })),
    )
  }

  private async farmerStep(user: User, event: UserEvent, now: number) {
    const id = user.lotId
    // answering Yes changes the lot, so it waits its turn behind any bid being placed
    const notify = id
      ? await this.locked(`lot:${id}`, () => this.farmerStepInner(user, event, now))
      : await this.farmerStepInner(user, event, now)
    await notify()
  }

  /** Changes and saves state. Returns the messages to send once the lock is released. */
  private async farmerStepInner(user: User, event: UserEvent, now: number): Promise<Notify> {
    const rec = user.lotId ? await this.getLot(user.lotId) : null
    const lotId =
      user.conv.step === 'confirm' ? `wa-${await this.d.store.incr('lots:seq')}` : 'wa-pending'
    const step = handle(user.conv, event, {
      now,
      lotId,
      lot: rec?.lot ?? null,
      hubName: this.d.cfg.hubName,
      windowMs: this.d.cfg.windowMs,
      photoId: user.pendingPhoto ?? undefined,
    })
    user.conv = step.state

    if (step.lot) {
      const created: LotRec = {
        lot: step.lot,
        farmer: user.phone,
        mediaId: user.pendingPhoto ?? '',
        phones: {},
      }
      user.lotId = step.lot.id
      await this.saveLot(step.lot.id, created)
      await this.addOpen(step.lot.id)
      return async () => {
        await this.say(user, step.bot, created.lot)
        await this.alertBuyers(created)
      }
    }
    if (step.update && rec) {
      const next = { ...rec, lot: step.update }
      await this.saveLot(step.update.id, next)
      return async () => {
        await this.say(user, step.bot, next.lot)
        await this.closeOut(next)
      }
    }
    return () => this.say(user, step.bot, rec?.lot ?? null)
  }

  /** Sends the conversation's lines. At the confirm step the last line carries Yes / Wait buttons. */
  private async say(user: User, lines: BotLine[], lot: Lot | null) {
    const withButtons = user.conv.step === 'confirm'
    for (let i = 0; i < lines.length; i++) {
      const body = lineText(user.lang, lines[i], lot, this.d.cfg.hubName)
      if (withButtons && i === lines.length - 1) {
        await this.buttons(user.phone, body, this.yesWait(user.lang))
      } else {
        await this.text(user.phone, body)
      }
    }
  }

  // buyers: alerts and bids

  private async alertBuyers(rec: LotRec) {
    const lot = rec.lot
    const phones = (await this.d.store.get<string[]>(`subs:${lot.crop}`)) ?? []
    for (const phone of phones) {
      if (phone === rec.farmer) continue
      const { user } = await this.user(phone)
      user.lastAlert = lot.id
      await this.saveUser(user)
      const body = t(user.lang, 'wa.alert', {
        crop: cropName(user.lang, lot.crop),
        qty: lot.quantityQuintal,
        grade: lot.grade.label,
        minutes: Math.round(lot.windowMs / 60_000),
      })
      await this.buttons(phone, body, [this.bidButton(user.lang, lot)], rec.mediaId || undefined)
    }
  }

  private async buyerBid(user: User, lotId: string, amount: number | undefined, now: number) {
    if (!lotId) return this.text(user.phone, t(user.lang, 'wa.noLot'))
    let notify: Notify
    try {
      notify = await this.locked(`lot:${lotId}`, () =>
        this.placeUnderLock(user, lotId, amount, now),
      )
    } catch (e) {
      this.log(`bid from ${maskPhone(user.phone)} not placed: ${(e as Error).message}`)
      return this.text(user.phone, t(user.lang, 'bot.error'))
    }
    await notify()
  }

  /** Decides and saves under the lock. Returns the messages to send once the lock is released. */
  private async placeUnderLock(
    user: User,
    lotId: string,
    amount: number | undefined,
    now: number,
  ): Promise<Notify> {
    const rec = lotId ? await this.getLot(lotId) : null
    const say =
      (body: string): Notify =>
      () =>
        this.text(user.phone, body)
    if (!rec) return say(t(user.lang, 'wa.noLot'))
    if (rec.farmer === user.phone) return say(t(user.lang, 'wa.ownLot'))
    const lot = tick(rec.lot, now)
    if (lot.status !== 'open') {
      await this.saveLot(lotId, { ...rec, lot })
      return say(t(user.lang, 'wa.lotClosed'))
    }
    const cap = MAX_BID_TIMES_MANDI * DEMO_MANDI.pricePerQuintal[lot.crop]
    if (amount !== undefined && amount > cap) {
      return say(t(user.lang, 'wa.badAmount', { max: inr(cap) }))
    }
    const before = topBid(lot)
    const offer = amount ?? bidOffer(lot, DEMO_MANDI.pricePerQuintal[lot.crop])
    const r = placeBid(lot, user.buyerId, offer, now)

    if (!r.ok) {
      const top = topBid(lot)
      if (top && top.buyerId === user.buyerId) {
        return say(t(user.lang, 'wa.bidTop', { amount: inr(top.amount) }))
      }
      if (r.reason === 'bid-too-low' && top) {
        return () =>
          this.buttons(user.phone, t(user.lang, 'wa.stale', { amount: inr(top.amount) }), [
            this.bidButton(user.lang, lot),
          ])
      }
      return say(t(user.lang, 'wa.lotClosed'))
    }

    const next: LotRec = {
      ...rec,
      lot: r.lot,
      phones: { ...rec.phones, [user.buyerId]: user.phone },
    }
    await this.saveLot(lotId, next)
    const top = topBid(r.lot) as NonNullable<ReturnType<typeof topBid>>
    const prevPhone = before ? rec.phones[before.buyerId] : undefined

    // sent after the lock is released
    return async () => {
      await this.text(user.phone, t(user.lang, 'wa.bidTop', { amount: inr(top.amount) }))

      // the buyer who was on top hears about it, with a one-tap way back in
      if (prevPhone && prevPhone !== user.phone) {
        const { user: other } = await this.user(prevPhone)
        await this.buttons(prevPhone, t(other.lang, 'wa.outbid', { amount: inr(top.amount) }), [
          this.bidButton(other.lang, r.lot),
        ])
      }

      // the farmer sees only the top bid, and may sell when it meets the minimum price
      const { user: farmer } = await this.user(rec.farmer)
      const canAccept = farmerView(r.lot, []).canAccept
      const body = [
        t(farmer.lang, 'bid.sr', { amount: inr(top.amount) }),
        canAccept ? t(farmer.lang, 'wa.farmerAsk') : t(farmer.lang, 'bid.belowReserve'),
      ].join('\n')
      if (canAccept) await this.buttons(rec.farmer, body, this.yesWait(farmer.lang))
      else await this.text(rec.farmer, body)
    }
  }

  // closing

  /** Tells the winner and everyone else who bid. Called once the lot is sold. */
  private async closeOut(rec: LotRec) {
    const lot = rec.lot
    await this.removeOpen(lot.id)
    const winner = lot.sale ? rec.phones[lot.sale.buyerId] : undefined
    for (const [buyerId, phone] of Object.entries(rec.phones)) {
      const { user } = await this.user(phone)
      if (phone === winner && lot.sale && buyerId === lot.sale.buyerId) {
        await this.text(
          phone,
          t(user.lang, 'wa.won', {
            crop: cropName(user.lang, lot.crop),
            qty: lot.quantityQuintal,
            amount: inr(lot.sale.amount),
            hub: this.d.cfg.hubName,
          }),
        )
      } else {
        await this.text(phone, t(user.lang, 'wa.lotClosed'))
      }
    }
  }

  private removeOpen(id: string) {
    return this.locked('open', async () => {
      await this.d.store.set(
        'lots:open',
        (await this.openList()).filter((x) => x !== id),
      )
    })
  }

  /**
   * Serverless functions have no timers, so windows are closed when the next message arrives.
   * Lots whose time ran out are closed here and the people involved are told.
   */
  async sweep(now: number): Promise<void> {
    for (const id of await this.openList()) {
      // a lot someone else is working on is skipped; the next message will close it
      const notify = await this.tryLocked(`lot:${id}`, () => this.sweepOne(id, now))
      await notify?.()
    }
  }

  private async sweepOne(id: string, now: number): Promise<Notify | undefined> {
    const rec = await this.getLot(id)
    if (!rec) {
      await this.removeOpen(id)
      return undefined
    }
    const lot = tick(rec.lot, now)
    if (lot.status !== 'closed') return undefined
    await this.saveLot(id, { ...rec, lot })
    await this.removeOpen(id)
    const { user: farmer } = await this.user(rec.farmer)
    farmer.conv = { ...farmer.conv, step: 'closed' }
    await this.saveUser(farmer)
    return async () => {
      await this.text(
        farmer.phone,
        t(farmer.lang, lot.outcome === 'no-bids' ? 'bot.noBidsClosed' : 'bot.expired'),
      )
      for (const phone of Object.values(rec.phones)) {
        const { user } = await this.user(phone)
        await this.text(phone, t(user.lang, 'wa.lotClosed'))
      }
    }
  }
}
