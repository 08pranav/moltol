import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test } from 'vitest'
import { createLot, openLot, MINUTE } from '../../engine'
import { BuyerPhone } from './BuyerPhone'
import { DemoSession } from './session'

afterEach(cleanup)

function setup() {
  const session = new DemoSession({ script: false, tickMs: 5 })
  session.start()
  render(<BuyerPhone lang="en" onLangChange={() => {}} session={session} pace={0} />)
  return session
}

function post(session: DemoSession) {
  const made = createLot({
    id: 'L-1',
    hubId: 'h1',
    crop: 'onion',
    quantityQuintal: 12,
    photoId: 'p1',
    grade: 'B',
    reservePrice: 1500,
    windowMs: 20 * MINUTE,
  })
  if (!made.ok) throw new Error(made.reason)
  const opened = openLot(made.lot, session.now())
  if (!opened.ok) throw new Error(opened.reason)
  act(() => session.openLot(opened.lot))
}

describe('buyer phone', () => {
  test('greets the buyer, then shows the lot alert with a Bid button', async () => {
    const session = setup()
    expect(await screen.findByText(/verified buyer/)).toBeTruthy()
    post(session)
    expect(await screen.findByText(/New lot: onion, 12 quintal/i)).toBeTruthy()
    expect(await screen.findByTestId('buyer-bid')).toBeTruthy()
    session.stop()
  })

  test('Bid asks for a payment term, then places the bid and confirms', async () => {
    const user = userEvent.setup()
    const session = setup()
    post(session)
    await user.click(await screen.findByTestId('buyer-bid'))
    const sheet = screen.getByRole('dialog')
    await user.click(within(sheet).getByRole('button', { name: /weigh-in/ }))
    await waitFor(() => expect(session.getLot()?.bids.length).toBe(1))
    expect(await screen.findByText(/is the top bid/)).toBeTruthy()
    session.stop()
  })

  test('a credit term is flagged in the list', async () => {
    const user = userEvent.setup()
    const session = setup()
    post(session)
    await user.click(await screen.findByTestId('buyer-bid'))
    expect(within(screen.getByRole('dialog')).getAllByText('Credit').length).toBeGreaterThan(0)
    session.stop()
  })
})
