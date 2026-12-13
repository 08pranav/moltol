import { describe, expect, test } from 'vitest'
import { placeBid, type Lot } from '../../engine'
import { handle, intro, START, type ConvState, type Context, type UserEvent } from './conversation'

const ctx: Context = { now: 1_000_000, lotId: 'lot-1' }

function run(events: UserEvent[], from: ConvState = START) {
  let state = from
  const steps = events.map((e) => {
    const s = handle(state, e, ctx)
    state = s.state
    return s
  })
  return { state, steps, last: steps[steps.length - 1] }
}

describe('intake flow', () => {
  test('starts with a greeting and a request for a photo', () => {
    expect(intro().map((l) => l.key)).toEqual(['bot.greeting', 'bot.askPhoto'])
  })

  test('photo, quantity, yes opens a lot', () => {
    const { state, last } = run([
      { type: 'photo', crop: 'onion' },
      { type: 'text', text: '20 quintal' },
      { type: 'quick', id: 'yes' },
    ])
    expect(state.step).toBe('bidding')
    expect(last.lot).toMatchObject({
      id: 'lot-1',
      crop: 'onion',
      quantityQuintal: 20,
      photoId: 'preset-onion',
      status: 'open',
      opensAt: 1_000_000,
    })
    expect(last.lot?.grade).toEqual({ label: 'B+', indicative: true })
    expect(last.bot.map((l) => l.key)).toEqual(['bot.posted', 'bot.postedNext', 'bid.title'])
    expect(last.bot[2].live).toBe(true)
    expect(last.bot[0].vars).toEqual({ minutes: 20 })
  })

  test('the confirm message carries crop, quantity, indicative grade and a demo reserve', () => {
    const { last } = run([
      { type: 'photo', crop: 'tomato' },
      { type: 'text', text: '12' },
    ])
    expect(last.bot[0].key).toBe('bot.confirm')
    expect(last.bot[0].vars).toEqual({ crop: 'tomato', qty: 12, grade: 'B', reserve: '1,440' })
  })

  test('Hindi digits and units work', () => {
    const { last } = run([
      { type: 'photo', crop: 'potato' },
      { type: 'text', text: '२५ क्विंटल' },
    ])
    expect(last.state).toMatchObject({ step: 'confirm', quantity: 25 })
  })

  test('typed yes in either language confirms, including punctuation', () => {
    for (const word of ['हाँ', 'Yes', ' yes! ', '“हाँ”', 'haan', 'OK']) {
      const { state } = run([
        { type: 'photo', crop: 'onion' },
        { type: 'text', text: '20' },
        { type: 'text', text: word },
      ])
      expect(state.step, word).toBe('bidding')
    }
  })

  test('wait sends the farmer back to the quantity and keeps the photo', () => {
    const { state, last } = run([
      { type: 'photo', crop: 'onion' },
      { type: 'text', text: '20' },
      { type: 'quick', id: 'wait' },
    ])
    expect(state).toEqual({ step: 'quantity', crop: 'onion', quantity: null })
    expect(last.bot.map((l) => l.key)).toEqual(['bot.wait'])
  })

  test('a typed wait works too, and a new quantity can then be confirmed', () => {
    const { state, last } = run([
      { type: 'photo', crop: 'onion' },
      { type: 'text', text: '20' },
      { type: 'text', text: 'रुकिए' },
      { type: 'text', text: '35' },
      { type: 'quick', id: 'yes' },
    ])
    expect(state.step).toBe('bidding')
    expect(last.lot?.quantityQuintal).toBe(35)
  })
})

describe('mistakes stay on the same step', () => {
  test('text before a photo asks for the photo', () => {
    const { state, last } = run([{ type: 'text', text: '20' }])
    expect(state.step).toBe('photo')
    expect(last.bot[0].key).toBe('bot.askPhotoFirst')
  })

  test.each([
    ['abc', 'bot.badQuantity'],
    ['0.5', 'bot.tooLittle'],
    ['900', 'bot.tooMuch'],
  ])('quantity %j gives %s and does not advance', (text, key) => {
    const { state, last } = run([
      { type: 'photo', crop: 'onion' },
      { type: 'text', text },
    ])
    expect(state.step).toBe('quantity')
    expect(last.bot[0].key).toBe(key)
  })

  test('an unclear reply at confirm shows the hint and creates no lot', () => {
    const { state, last } = run([
      { type: 'photo', crop: 'onion' },
      { type: 'text', text: '20' },
      { type: 'text', text: 'maybe' },
    ])
    expect(state.step).toBe('confirm')
    expect(last.bot[0].key).toBe('bot.confirmHint')
    expect(last.lot).toBeUndefined()
  })

  test('after posting, further messages do not create another lot', () => {
    const { state, last } = run([
      { type: 'photo', crop: 'onion' },
      { type: 'text', text: '20' },
      { type: 'quick', id: 'yes' },
      { type: 'text', text: 'hello' },
    ])
    expect(state.step).toBe('bidding')
    expect(last.lot).toBeUndefined()
    expect(last.bot[0].key).toBe('bot.alreadyPosted')
  })

  test("the farmer's bubble shows what they sent", () => {
    const { steps } = run([
      { type: 'photo', crop: 'onion' },
      { type: 'text', text: ' 20 ' },
      { type: 'quick', id: 'yes' },
    ])
    expect(steps.map((s) => s.user)).toEqual([
      { kind: 'photo', crop: 'onion' },
      { kind: 'typed', text: '20' },
      { kind: 'quick', key: 'ui.yes' },
    ])
  })
})

describe('bidding step', () => {
  function openedLot() {
    const { state, last } = run([
      { type: 'photo', crop: 'onion' },
      { type: 'text', text: '20' },
      { type: 'quick', id: 'yes' },
    ])
    return { state, lot: last.lot as Lot }
  }
  const withBid = (lot: Lot, amount: number): Lot =>
    (placeBid(lot, 'buyer-101', amount, lot.opensAt! + 1000) as { lot: Lot }).lot
  const bidCtx = (lot: Lot): Context => ({
    ...ctx,
    now: lot.opensAt! + 5000,
    lot,
    hubName: 'Demo Hub N-2',
  })

  test('yes at or above the reserve sells and returns the closed lot', () => {
    const { state, lot } = openedLot()
    const s = handle(state, { type: 'quick', id: 'yes' }, bidCtx(withBid(lot, 2000)))
    expect(s.state.step).toBe('sold')
    expect(s.update).toMatchObject({ status: 'closed', outcome: 'sold' })
    expect(s.bot[0]).toEqual({ key: 'bot.sold', vars: { amount: '2,000', hub: 'Demo Hub N-2' } })
  })

  test('typed yes works as well', () => {
    const { state, lot } = openedLot()
    const s = handle(state, { type: 'text', text: 'हाँ' }, bidCtx(withBid(lot, 2000)))
    expect(s.state.step).toBe('sold')
  })

  test('yes under the reserve is explained and nothing is sold', () => {
    const { state, lot } = openedLot()
    const s = handle(state, { type: 'quick', id: 'yes' }, bidCtx(withBid(lot, 1500)))
    expect(s.state.step).toBe('bidding')
    expect(s.update).toBeUndefined()
    expect(s.bot[0].key).toBe('bot.reserveNotMet')
  })

  test('yes with no bids says so', () => {
    const { state, lot } = openedLot()
    const s = handle(state, { type: 'quick', id: 'yes' }, bidCtx(lot))
    expect(s.bot[0].key).toBe('bot.noBidsYet')
    expect(s.state.step).toBe('bidding')
  })

  test('wait keeps the lot open', () => {
    const { state, lot } = openedLot()
    const s = handle(state, { type: 'quick', id: 'wait' }, bidCtx(withBid(lot, 2000)))
    expect(s.state.step).toBe('bidding')
    expect(s.bot[0].key).toBe('bot.keepWaiting')
    expect(s.update).toBeUndefined()
  })

  test('yes after the window closed moves the chat to closed', () => {
    const { state, lot } = openedLot()
    const late: Context = { ...bidCtx(withBid(lot, 2000)), now: lot.closesAt! + 1 }
    const s = handle(state, { type: 'quick', id: 'yes' }, late)
    expect(s.state.step).toBe('closed')
    expect(s.bot[0].key).toBe('bot.closedAlready')
  })

  test('once sold, a second yes does not sell again', () => {
    const { state, lot } = openedLot()
    const sold = handle(state, { type: 'quick', id: 'yes' }, bidCtx(withBid(lot, 2000)))
    const again = handle(sold.state, { type: 'quick', id: 'yes' }, bidCtx(sold.update!))
    expect(again.update).toBeUndefined()
    expect(again.state.step).toBe('sold')
  })
})
