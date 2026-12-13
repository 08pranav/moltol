import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test } from 'vitest'
import Preview from '../Preview'

afterEach(cleanup)

const FAST = { pace: 0, speed: 600, tickMs: 5 }

const stepsOf = () => screen.getByTestId('demo-log').dataset.steps ?? ''
const ladder = () =>
  Array.from(screen.getByTestId('ladder').querySelectorAll('li')).map((li) => li.textContent)

async function openPanel() {
  fireEvent.keyDown(window, { key: 'd' })
  return screen.findByRole('complementary', { name: 'Demo controls' })
}

async function runToEnd(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Run scripted demo' }))
  await waitFor(() => expect(stepsOf().endsWith('sold')).toBe(true), { timeout: 20_000 })
}

describe('demo panel', () => {
  test('is hidden until D is pressed, and D hides it again', async () => {
    render(<Preview {...FAST} buyer="dashboard" />)
    expect(screen.queryByRole('complementary', { name: 'Demo controls' })).toBeNull()
    await openPanel()
    fireEvent.keyDown(window, { key: 'D' })
    expect(screen.queryByRole('complementary', { name: 'Demo controls' })).toBeNull()
  })

  test('D typed into the chat box does not open the panel', async () => {
    const user = userEvent.setup()
    render(<Preview {...FAST} buyer="dashboard" />)
    await user.type(await screen.findByLabelText('संदेश लिहा'), 'dd')
    expect(screen.queryByRole('complementary', { name: 'Demo controls' })).toBeNull()
  })

  test('Hide for recording closes it', async () => {
    const user = userEvent.setup()
    render(<Preview {...FAST} buyer="dashboard" />)
    await openPanel()
    await user.click(screen.getByRole('button', { name: 'Hide for recording' }))
    expect(screen.queryByRole('complementary', { name: 'Demo controls' })).toBeNull()
  })

  test('the language buttons switch the chat', async () => {
    const user = userEvent.setup()
    render(<Preview {...FAST} buyer="dashboard" />)
    await openPanel()
    await user.click(screen.getByRole('button', { name: 'English', pressed: false }))
    expect(await screen.findByLabelText('Type a message')).toBeTruthy()
  })
})

describe('scripted demo', () => {
  test('pressing Run twice gives the identical sequence and bids', async () => {
    const user = userEvent.setup()
    render(<Preview {...FAST} buyer="dashboard" />)
    await openPanel()

    await runToEnd(user)
    const firstSteps = stepsOf()
    const firstLadder = ladder()
    expect(firstSteps).toBe('photo,quantity,post,buyers-bid,you-bid,farmer-yes,sold')
    expect(firstLadder.length).toBeGreaterThanOrEqual(18)
    expect(screen.getByTestId('sale-card')).toBeTruthy()

    await runToEnd(user)
    expect(stepsOf()).toBe(firstSteps)
    expect(ladder()).toEqual(firstLadder)
  }, 60_000)

  test('the story ends with a confirmation card and a sold dashboard', async () => {
    const user = userEvent.setup()
    render(<Preview {...FAST} buyer="dashboard" />)
    await openPanel()
    await runToEnd(user)
    const card = screen.getByTestId('sale-card')
    expect(within(card).getByText('विक्री पक्की')).toBeTruthy()
    expect(within(card).getByText('Demo Hub N-2')).toBeTruthy()
    expect(within(card).getByText('उद्या सकाळी 7:00 ते 9:00')).toBeTruthy()
    expect(within(card).getByText('(demo data)')).toBeTruthy()
    expect(within(card).getByText('पेमेंट')).toBeTruthy()
    expect(screen.getByText(/^Sold at ₹/)).toBeTruthy()
  }, 60_000)
})

describe('reset', () => {
  test('returns to a clean state without a reload, mid-run and after a run', async () => {
    const user = userEvent.setup()
    render(<Preview {...FAST} buyer="dashboard" />)
    await openPanel()
    await runToEnd(user)

    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(await screen.findByText('No lot yet')).toBeTruthy()
    expect(screen.queryByTestId('sale-card')).toBeNull()
    expect(stepsOf()).toBe('')
    expect(screen.getByRole('button', { name: 'Run scripted demo' })).toBeTruthy()
    // the chat starts over with its greeting and the three photo buttons
    expect(await screen.findByRole('button', { name: /कांदा चा फोटो पाठवा/ })).toBeTruthy()

    // Reset while running stops the run
    await user.click(screen.getByRole('button', { name: 'Run scripted demo' }))
    await waitFor(() => expect(stepsOf()).toContain('buyers-bid'), { timeout: 20_000 })
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(await screen.findByText('No lot yet')).toBeTruthy()
    await new Promise((r) => setTimeout(r, 400))
    expect(stepsOf()).toBe('')
    expect(screen.queryByTestId('ladder')).toBeNull()
  }, 60_000)
})
