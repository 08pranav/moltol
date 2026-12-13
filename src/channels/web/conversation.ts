import { createLot, farmerAccept, openLot, type Crop, type Lot } from '../../engine'
import type { MessageKey, Vars } from '../../i18n'
import { HUB_ID, PRESET_GRADE, defaultReserve } from './intake'
import { parseQuantity } from './quantity'

export type Step = 'photo' | 'quantity' | 'confirm' | 'bidding' | 'sold' | 'closed'

export interface ConvState {
  step: Step
  crop: Crop | null
  quantity: number | null
}

export const START: ConvState = { step: 'photo', crop: null, quantity: null }

export type UserEvent =
  | { type: 'photo'; crop: Crop }
  | { type: 'text'; text: string }
  | { type: 'quick'; id: 'yes' | 'wait' }
  /** The farmer picked one bid from the list */
  | { type: 'accept'; bidId: string }

/** What the farmer's own bubble shows */
export type UserBody =
  | { kind: 'photo'; crop: Crop }
  | { kind: 'typed'; text: string }
  | { kind: 'quick'; key: MessageKey }
  | { kind: 'accept'; amount: number }

/**
 * A bot line is a key plus values, so the chat can be re-rendered in the other language.
 * A `crop` value is a crop id; the renderer turns it into the crop's name.
 */
export interface BotLine {
  key: MessageKey
  vars?: Vars
  /** Render as the live top-bid card instead of text */
  live?: boolean
  /** Render as the sale confirmation card */
  card?: boolean
}

export interface Context {
  /** Engine time in ms */
  now: number
  lotId: string
  /** The lot as it stands now, once one is open */
  lot?: Lot | null
  hubName?: string
  /** Bid window for a new lot. Defaults to the engine's 20 minutes. */
  windowMs?: number
  /** Stored id of the farmer's photo. Defaults to the preset photo of the crop. */
  photoId?: string
}

export interface Step_ {
  state: ConvState
  user: UserBody
  bot: BotLine[]
  /** Set once, when the lot is created and opened */
  lot?: Lot
  /** Set when the farmer's "yes" sold the lot */
  update?: Lot
}

const YES = new Set([
  'हाँ',
  'हां',
  'हा',
  'ha',
  'haan',
  'han',
  'yes',
  'y',
  'ok',
  'okay',
  'जी',
  'जी हाँ',
])
const WAIT = new Set(['रुकिए', 'रुकिये', 'रुको', 'ठहरिए', 'wait', 'no', 'nahi', 'नहीं', 'ruko'])

function normalise(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[“”"'.!।,]+/g, '')
    .trim()
}

function userBody(event: UserEvent, lot?: Lot | null): UserBody {
  if (event.type === 'accept') {
    return { kind: 'accept', amount: lot?.bids.find((b) => b.id === event.bidId)?.amount ?? 0 }
  }
  if (event.type === 'photo') return { kind: 'photo', crop: event.crop }
  if (event.type === 'text') return { kind: 'typed', text: event.text.trim() }
  return { kind: 'quick', key: event.id === 'yes' ? 'ui.yes' : 'ui.wait' }
}

/** Reads a tapped button or a typed yes/wait at the confirm step */
function confirmChoice(event: UserEvent): 'yes' | 'wait' | null {
  if (event.type === 'quick') return event.id
  if (event.type === 'text') {
    const w = normalise(event.text)
    if (YES.has(w)) return 'yes'
    if (WAIT.has(w)) return 'wait'
  }
  return null
}

export function intro(): BotLine[] {
  return [{ key: 'bot.greeting' }, { key: 'bot.askPhoto' }]
}

/** One farmer action in, the next state and the bot's reply lines out. Pure. */
export function handle(state: ConvState, event: UserEvent, ctx: Context): Step_ {
  const user = userBody(event, ctx.lot)
  const stay = (bot: BotLine[]): Step_ => ({ state, user, bot })

  switch (state.step) {
    case 'photo': {
      if (event.type === 'photo') {
        return {
          state: { step: 'quantity', crop: event.crop, quantity: null },
          user,
          bot: [{ key: 'bot.gotPhoto' }, { key: 'bot.askQuantity' }],
        }
      }
      return stay([{ key: 'bot.askPhotoFirst' }])
    }

    case 'quantity': {
      if (event.type !== 'text') return stay([{ key: 'bot.askQuantity' }])
      const q = parseQuantity(event.text)
      if (!q.ok) {
        const key =
          q.reason === 'too-little'
            ? 'bot.tooLittle'
            : q.reason === 'too-much'
              ? 'bot.tooMuch'
              : 'bot.badQuantity'
        return stay([{ key }])
      }
      const crop = state.crop as Crop
      return {
        state: { step: 'confirm', crop, quantity: q.quintal },
        user,
        bot: [
          {
            key: 'bot.confirm',
            vars: {
              crop,
              qty: q.quintal,
              grade: PRESET_GRADE[crop],
              reserve: defaultReserve(crop).toLocaleString('en-IN'),
            },
          },
        ],
      }
    }

    case 'confirm': {
      const choice = confirmChoice(event)
      if (choice === 'wait') {
        return {
          state: { step: 'quantity', crop: state.crop, quantity: null },
          user,
          bot: [{ key: 'bot.wait' }],
        }
      }
      if (choice === 'yes') {
        const crop = state.crop as Crop
        const made = createLot({
          id: ctx.lotId,
          hubId: HUB_ID,
          crop,
          quantityQuintal: state.quantity as number,
          photoId: ctx.photoId ?? `preset-${crop}`,
          grade: PRESET_GRADE[crop],
          reservePrice: defaultReserve(crop),
          windowMs: ctx.windowMs,
        })
        const opened = made.ok ? openLot(made.lot, ctx.now) : null
        if (!opened || !opened.ok) return stay([{ key: 'bot.error' }])
        return {
          state: { step: 'bidding', crop, quantity: state.quantity },
          user,
          bot: [
            { key: 'bot.posted', vars: { minutes: Math.round(opened.lot.windowMs / 60_000) } },
            { key: 'bot.postedNext' },
            { key: 'bid.title', live: true },
          ],
          lot: opened.lot,
        }
      }
      return stay([{ key: 'bot.confirmHint' }])
    }

    case 'bidding': {
      const choice = event.type === 'accept' ? 'yes' : confirmChoice(event)
      if (choice === 'wait') return stay([{ key: 'bot.keepWaiting' }])
      if (choice !== 'yes') return stay([{ key: 'bot.alreadyPosted' }])
      if (!ctx.lot) return stay([{ key: 'bot.noBidsYet' }])

      const r = farmerAccept(ctx.lot, ctx.now, event.type === 'accept' ? event.bidId : undefined)
      if (r.ok && r.lot.sale) {
        return {
          state: { ...state, step: 'sold' },
          user,
          bot: [
            {
              key: 'bot.sold',
              vars: { amount: r.lot.sale.amount.toLocaleString('en-IN'), hub: ctx.hubName ?? '' },
            },
            { key: 'card.title', card: true },
          ],
          update: r.lot,
        }
      }
      if (!r.ok && r.reason === 'reserve-not-met') return stay([{ key: 'bot.reserveNotMet' }])
      if (!r.ok && r.reason === 'no-bids') return stay([{ key: 'bot.noBidsYet' }])
      if (!r.ok && r.reason === 'no-such-bid') return stay([{ key: 'bot.error' }])
      return { state: { ...state, step: 'closed' }, user, bot: [{ key: 'bot.closedAlready' }] }
    }

    case 'sold':
    case 'closed':
      return stay([{ key: state.step === 'sold' ? 'bot.alreadyPosted' : 'bot.closedAlready' }])
  }
}
