// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { DEMO_BUYERS, MINUTE, createLot, openLot, topBid, type Lot } from '../../engine'
import { DemoSession, YOU } from './session'

function makeLot(session: DemoSession, reservePrice = 1890): Lot {
  const made = createLot({
    id: 'lot-1',
    hubId: 'hub-demo-1',
    crop: 'onion',
    quantityQuintal: 20,
    photoId: 'preset-onion',
    grade: 'B+',
    reservePrice,
  }) as { lot: Lot }
  return (openLot(made.lot, session.now()) as { lot: Lot }).lot
}

let real = 0
const realNow = () => real

beforeEach(() => {
  real = 1_000_000
  vi.useFakeTimers()
})
afterEach(() => vi.useRealTimers())

/** Advance real time in small steps so the session ticks as it would in a browser. */
function advance(session: DemoSession, ms: number) {
  const step = 100
  for (let t = 0; t < ms; t += step) {
    real += step
    vi.advanceTimersByTime(step)
  }
  expect(session.getLot()).toBeDefined()
}

describe('session with hand-driven bids', () => {
  test('starts empty and tells listeners when a lot opens', () => {
    const s = new DemoSession({ script: false, realNow })
    const heard = vi.fn()
    s.subscribe(heard)
    expect(s.getLot()).toBeNull()
    s.openLot(makeLot(s))
    expect(heard).toHaveBeenCalledTimes(1)
    expect(s.getLot()?.status).toBe('open')
  })

  test('a bid reaches listeners synchronously, before bid() returns', () => {
    const s = new DemoSession({ script: false, realNow })
    s.openLot(makeLot(s))
    let seen: number | undefined
    s.subscribe(() => (seen = topBid(s.getLot() as Lot)?.amount))
    const r = s.bid(YOU.id, 1840)
    expect(r.ok).toBe(true)
    expect(seen).toBe(1840)
  })

  test('a refused bid changes nothing and does not notify', () => {
    const s = new DemoSession({ script: false, realNow })
    s.openLot(makeLot(s))
    s.bid(YOU.id, 1840)
    const heard = vi.fn()
    s.subscribe(heard)
    expect(s.bid('buyer-101', 1845)).toMatchObject({ ok: false, reason: 'bid-too-low' })
    expect(heard).not.toHaveBeenCalled()
  })

  test('the farmer accepting sells to the top bid and notifies', () => {
    const s = new DemoSession({ script: false, realNow })
    s.openLot(makeLot(s))
    s.bid('buyer-101', 1900)
    const heard = vi.fn()
    s.subscribe(heard)
    const r = s.accept()
    expect(r.ok).toBe(true)
    expect(heard).toHaveBeenCalled()
    expect(s.getLot()).toMatchObject({ status: 'closed', outcome: 'sold' })
    expect(s.getLot()?.sale?.buyerId).toBe('buyer-101')
  })

  test('the farmer accepting under the reserve is refused', () => {
    const s = new DemoSession({ script: false, realNow })
    s.openLot(makeLot(s, 2000))
    s.bid('buyer-101', 1900)
    expect(s.accept()).toMatchObject({ ok: false, reason: 'reserve-not-met' })
    expect(s.getLot()?.status).toBe('open')
  })

  test('without a lot, bids and accepts are refused', () => {
    const s = new DemoSession({ script: false, realNow })
    expect(s.bid(YOU.id, 100).ok).toBe(false)
    expect(s.accept().ok).toBe(false)
  })

  test('reset empties the session and notifies', () => {
    const s = new DemoSession({ script: false, realNow })
    s.openLot(makeLot(s))
    const heard = vi.fn()
    s.subscribe(heard)
    s.reset()
    expect(s.getLot()).toBeNull()
    expect(heard).toHaveBeenCalled()
  })
})

describe('session clock and closing', () => {
  test('the demo speed plays 20 minutes in 90 seconds, then the lot closes', () => {
    const s = new DemoSession({ script: false, realNow })
    s.start()
    s.openLot(makeLot(s))
    advance(s, 89_000)
    expect(s.getLot()?.status).toBe('open')
    advance(s, 1_500)
    expect(s.getLot()).toMatchObject({ status: 'closed', outcome: 'no-bids' })
    s.stop()
  })

  test('engine time moves 13x faster than real time', () => {
    const s = new DemoSession({ script: false, realNow })
    const t0 = s.now()
    real += 1000
    expect(s.now() - t0).toBeCloseTo(13_333, -2)
    expect(s.speed).toBeCloseTo((20 * MINUTE) / 90_000, 5)
  })

  test('with bids but no yes, the window ends as expired', () => {
    const s = new DemoSession({ script: false, realNow })
    s.start()
    s.openLot(makeLot(s))
    s.bid('buyer-101', 1900)
    advance(s, 91_000)
    expect(s.getLot()).toMatchObject({ status: 'closed', outcome: 'expired' })
    s.stop()
  })

  test('clock listeners hear every tick', () => {
    const s = new DemoSession({ script: false, tickMs: 100, realNow })
    const heard = vi.fn()
    s.subscribeClock(heard)
    s.start()
    advance(s, 1000)
    expect(heard.mock.calls.length).toBeGreaterThanOrEqual(9)
    s.stop()
  })
})

describe('scripted competing buyers', () => {
  function runScripted(): { amounts: number[]; who: string[]; extensions: number } {
    real = 1_000_000
    const s = new DemoSession({ realNow })
    s.start()
    s.openLot(makeLot(s))
    advance(s, 60_000)
    const lot = s.getLot() as Lot
    s.stop()
    return {
      amounts: lot.bids.map((b) => b.amount),
      who: lot.bids.map((b) => b.buyerId),
      extensions: lot.extensions,
    }
  }

  test('bids arrive on their own, from the seeded buyers only', () => {
    const r = runScripted()
    expect(r.amounts.length).toBeGreaterThan(8)
    for (const id of r.who) expect(DEMO_BUYERS.map((b) => b.id)).toContain(id)
    expect(r.amounts[0]).toBe(1840)
  })

  test('two runs are identical, bid for bid', () => {
    expect(runScripted()).toEqual(runScripted())
  })

  test('a different seed gives a different run', () => {
    real = 1_000_000
    const a = new DemoSession({ realNow, seed: 1 })
    a.start()
    a.openLot(makeLot(a))
    advance(a, 60_000)
    const first = (a.getLot() as Lot).bids.map((b) => b.amount)
    a.stop()
    expect(first).not.toEqual(runScripted().amounts)
  })

  test('a bid from the dashboard is outbid by the script, never rejected for being the top', () => {
    real = 1_000_000
    const s = new DemoSession({ realNow })
    s.start()
    s.openLot(makeLot(s))
    advance(s, 20_000)
    const top = topBid(s.getLot() as Lot)!
    expect(s.bid(YOU.id, top.amount + 10).ok).toBe(true)
    advance(s, 20_000)
    const lot = s.getLot() as Lot
    expect(lot.bids.some((b) => b.buyerId === YOU.id)).toBe(true)
    expect(topBid(lot)!.buyerId).not.toBe(YOU.id)
    s.stop()
  })

  test('the late bid extends the window and the lot is still open past 90 seconds', () => {
    real = 1_000_000
    const s = new DemoSession({ realNow })
    s.start()
    s.openLot(makeLot(s))
    advance(s, 90_000)
    expect(s.getLot()?.extensions).toBe(1)
    expect(s.getLot()?.status).toBe('open')
    s.stop()
  })
})
