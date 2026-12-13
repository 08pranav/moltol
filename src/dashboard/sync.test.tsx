import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, test } from 'vitest'
import { ChatPhone } from '../channels/web/ChatPhone'
import { DemoSession } from '../channels/web/session'
import { Dashboard } from './Dashboard'

function Both({ session }: { session: DemoSession }) {
  const [lang, setLang] = useState<'hi' | 'en'>('en')
  return (
    <>
      <ChatPhone lang={lang} onLangChange={setLang} pace={0} session={session} />
      <Dashboard session={session} />
    </>
  )
}

async function postLot(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Send Onion photo' }))
  await screen.findByText(/How much do you have/)
  await user.type(screen.getByLabelText('Type a message'), '20{Enter}')
  await user.click(await screen.findByRole('button', { name: 'Yes' }))
  await screen.findByTestId('live-bid')
}

describe('chat and dashboard share one lot', () => {
  afterEach(cleanup)

  test('before a lot is posted the dashboard waits', () => {
    render(<Both session={new DemoSession({ script: false })} />)
    expect(screen.getByText('No lot yet')).toBeTruthy()
  })

  test('the lot appears on the dashboard with grade and trust line', async () => {
    const user = userEvent.setup()
    render(<Both session={new DemoSession({ script: false })} />)
    await postLot(user)
    expect(await screen.findByText('Onion, 20 quintal')).toBeTruthy()
    expect(screen.getByText('Indicative grade B+')).toBeTruthy()
    expect(screen.getByText('Hub weighs and grades before payment.')).toBeTruthy()
    expect(screen.getByText('demo data')).toBeTruthy()
  })

  test('a dashboard bid shows in the chat within one second', async () => {
    const user = userEvent.setup()
    render(<Both session={new DemoSession({ script: false })} />)
    await postLot(user)
    const live = screen.getByTestId('live-bid')
    expect(within(live).getByText(/No bids yet/)).toBeTruthy()

    const button = await screen.findByTestId('bid-button')
    const t0 = performance.now()
    await user.click(button)
    await waitFor(() => expect(within(live).getByText('₹1,840')).toBeTruthy(), {
      timeout: 1000,
    })
    expect(performance.now() - t0).toBeLessThan(1000)
    expect(screen.getByText('You hold the top bid.')).toBeTruthy()
  })

  test('the button always offers the next valid step', async () => {
    const user = userEvent.setup()
    const session = new DemoSession({ script: false })
    render(<Both session={session} />)
    await postLot(user)
    const button = await screen.findByTestId('bid-button')
    const first = button.textContent
    act(() => void session.bid('buyer-101', 2000))
    await waitFor(() => expect(screen.getByTestId('bid-button').textContent).not.toBe(first))
    expect(screen.getByTestId('bid-button').textContent).toBe('Bid ₹2,010')
  })

  test('the farmer saying yes shows as sold on the dashboard', async () => {
    const user = userEvent.setup()
    const session = new DemoSession({ script: false })
    render(<Both session={session} />)
    await postLot(user)
    act(() => void session.bid('buyer-101', 2000))
    await screen.findByText('₹2,000', { selector: '.wa__live-amount' })
    await user.click(await screen.findByRole('button', { name: 'Yes' }))
    expect(await screen.findByText('Sold at ₹2,000 per quintal')).toBeTruthy()
    expect(screen.queryByTestId('bid-button')).toBeNull()
  })

  test('the farmer sees the top bid only, never other bidders', async () => {
    const user = userEvent.setup()
    const session = new DemoSession({ script: false })
    render(<Both session={session} />)
    await postLot(user)
    act(() => {
      session.bid('buyer-101', 1900)
      session.bid('buyer-102', 1950)
    })
    const live = screen.getByTestId('live-bid')
    await within(live).findByText('₹1,950')
    expect(within(live).queryByText('₹1,900')).toBeNull()
    expect(live.textContent).not.toMatch(/B-10\d|H-10\d|Mandi/)
  })
})
