import { DEMO_MANDI, topBid, type Lot } from '../engine'
import { bidOffer } from '../data/script'
import type { ChatControl } from '../channels/web/ChatPhone'
import { YOU, type DemoSession } from '../channels/web/session'

export type DemoStep =
  'photo' | 'quantity' | 'post' | 'buyers-bid' | 'you-bid' | 'farmer-yes' | 'sold'

export interface RunDeps {
  session: DemoSession
  /** The chat, once it has mounted. Null while it remounts after a reset. */
  chat: () => ChatControl | null
  signal: AbortSignal
  log: (step: DemoStep) => void
  /** Real milliseconds between checks */
  pollMs?: number
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new DOMException('stopped', 'AbortError'))
    const id = setTimeout(resolve, ms)
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(id)
        reject(new DOMException('stopped', 'AbortError'))
      },
      { once: true },
    )
  })

/** Polls until the check passes. Every step below waits on state, never on a fixed time. */
async function until(check: () => boolean, deps: RunDeps) {
  while (!check()) await sleep(deps.pollMs ?? 100, deps.signal)
}

/** Bids that must be on the ladder before the buyer on the dashboard joins in */
const YOU_JOIN_AFTER = 6
/** Bids on the ladder before the farmer says yes */
const FARMER_YES_AFTER = 18

/**
 * The two-minute story. The farmer posts onions, buyers bid, the dashboard user bids once,
 * the farmer says yes. Steps wait for state (chat ready, number of bids), so the same
 * seed always produces the same sequence of bids.
 */
export async function runDemo(deps: RunDeps): Promise<void> {
  const { session, log } = deps
  const lot = (): Lot | null => session.getLot()
  const chatReady = () => deps.chat()?.ready() === true

  await until(chatReady, deps)
  log('photo')
  deps.chat()!.photo('onion')

  await until(chatReady, deps)
  log('quantity')
  await deps.chat()!.type('20 quintal')

  await until(chatReady, deps)
  log('post')
  deps.chat()!.yes()

  await until(() => lot()?.status === 'open' && chatReady(), deps)
  log('buyers-bid')

  await until(() => (lot()?.bids.length ?? 0) >= YOU_JOIN_AFTER, deps)
  const l = lot() as Lot
  session.bid(YOU.id, bidOffer(l, DEMO_MANDI.pricePerQuintal[l.crop]))
  log('you-bid')

  await until(() => {
    const cur = lot()
    const top = cur ? topBid(cur) : undefined
    return !!cur && !!top && cur.bids.length >= FARMER_YES_AFTER && top.amount >= cur.reservePrice
  }, deps)
  await until(chatReady, deps)
  log('farmer-yes')
  deps.chat()!.yes()

  await until(() => lot()?.status === 'closed' && chatReady(), deps)
  log('sold')
}
