import { createLot, openLot, type Crop, type Lot } from '../../engine'
import type { MessageKey, Vars } from '../../i18n'
import { HUB_ID, PRESET_GRADE, defaultReserve } from './intake'
import { parseQuantity } from './quantity'

export type Step = 'photo' | 'quantity' | 'confirm' | 'done'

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

/** What the farmer's own bubble shows */
export type UserBody =
  | { kind: 'photo'; crop: Crop }
  | { kind: 'typed'; text: string }
  | { kind: 'quick'; key: MessageKey }

/**
 * A bot line is a key plus values, so the chat can be re-rendered in the other language.
 * A `crop` value is a crop id; the renderer turns it into the crop's name.
 */
export interface BotLine {
  key: MessageKey
  vars?: Vars
}

export interface Context {
  /** Engine time in ms */
  now: number
  lotId: string
}

export interface Step_ {
  state: ConvState
  user: UserBody
  bot: BotLine[]
  /** Set once, when the lot is created and opened */
  lot?: Lot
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

function userBody(event: UserEvent): UserBody {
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
  const user = userBody(event)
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
          photoId: `preset-${crop}`,
          grade: PRESET_GRADE[crop],
          reservePrice: defaultReserve(crop),
        })
        const opened = made.ok ? openLot(made.lot, ctx.now) : null
        if (!opened || !opened.ok) return stay([{ key: 'bot.error' }])
        return {
          state: { step: 'done', crop, quantity: state.quantity },
          user,
          bot: [
            { key: 'bot.posted', vars: { minutes: Math.round(opened.lot.windowMs / 60_000) } },
            { key: 'bot.postedNext' },
          ],
          lot: opened.lot,
        }
      }
      return stay([{ key: 'bot.confirmHint' }])
    }

    case 'done':
      return stay([{ key: 'bot.alreadyPosted' }])
  }
}
