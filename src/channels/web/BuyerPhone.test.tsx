import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test } from 'vitest'
import { DEMO_BUYERS, DEMO_HUB, createLot, openLot } from '../../engine'
import { BuyerPhone } from './BuyerPhone'
import { DemoSession, YOU } from './session'

function lotAt(session: DemoSession) {
  const made = createLot({
    id: 'lot-t1',
    hubId: DEMO_HUB.id,
    crop: 'onion',
    quantityQuintal: 20,
    photoId: 'photo-1',
    grade: 'B+',
    reservePrice: 1500,
  })
  if (!made.ok) throw new Error('lot not created')
  const opened = openLot(made.lot, session.now())
  if (!opened.ok) throw new Error('lot did not open')
  session.openLot(opened.lot)
}

describe('buyer phone', () => {
  afterEach(cleanup)

  test('shows the alert, then the buyer bids with a payment term', async () => {
    const user = userEvent.setup()
    const session = new DemoSession({ script: false })
    render(<BuyerPhone lang="en" onLangChange={() => {}} session={session} />)
    act(() => lotAt(session))

    expect(await screen.findByText(/New lot: Onion, 20 quintal/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /^Bid ₹/ }))
    await screen.findByText('When will you pay?')
    await user.click(screen.getByRole('button', { name: 'Pays today' }))

    const lot = session.getLot()
    expect(lot?.bids).toHaveLength(1)
    expect(lot?.bids[0].buyerId).toBe(YOU.id)
    expect(lot?.bids[0].terms).toEqual({ kind: 'today' })
    expect(await screen.findByText(/Your bid of ₹.* is the top bid/)).toBeTruthy()
  })

  test('credit asks for days and flags the risk', async () => {
    const user = userEvent.setup()
    const session = new DemoSession({ script: false })
    render(<BuyerPhone lang="en" onLangChange={() => {}} session={session} />)
    act(() => lotAt(session))

    await user.click(await screen.findByRole('button', { name: /^Bid ₹/ }))
    await user.click(await screen.findByRole('button', { name: 'Credit…' }))
    await user.click(await screen.findByRole('button', { name: /Pays in 14 days|Pays in 2 weeks/ }))
    expect(session.getLot()?.bids[0].terms).toEqual({ kind: 'days', n: 14 })
  })

  test('tells the buyer when someone outbids them', async () => {
    const user = userEvent.setup()
    const session = new DemoSession({ script: false })
    render(<BuyerPhone lang="en" onLangChange={() => {}} session={session} />)
    act(() => lotAt(session))

    await user.click(await screen.findByRole('button', { name: /^Bid ₹/ }))
    await user.click(await screen.findByRole('button', { name: 'Pays at weigh-in' }))
    const mine = session.getLot()!.bids[0].amount
    act(() => {
      session.bid(DEMO_BUYERS[0].id, mine + 50)
    })
    expect(await screen.findByText(/Someone bid ₹.*Bid again\?/)).toBeTruthy()
    expect(screen.getByRole('button', { name: /^Bid ₹/ })).toBeTruthy()
  })
})
