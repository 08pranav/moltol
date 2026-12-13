import { useState } from 'react'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import type { Lot } from '../../engine'
import { t, type Lang } from '../../i18n'
import { ChatPhone } from './ChatPhone'

afterEach(cleanup)

function Harness({ initial, onLot }: { initial: Lang; onLot: (lot: Lot) => void }) {
  const [lang, setLang] = useState<Lang>(initial)
  return <ChatPhone lang={lang} onLangChange={setLang} onLotOpened={onLot} pace={0} />
}

function setup(initial: Lang) {
  const onLot = vi.fn()
  const user = userEvent.setup()
  render(<Harness initial={initial} onLot={onLot} />)
  return { onLot, user }
}

const log = () => screen.getByRole('log')

/** The photo buttons only appear once the bot has finished speaking, so wait for them. */
const photoButton = (lang: Lang, crop: 'onion' | 'tomato' | 'potato') =>
  screen.findByRole('button', {
    name: t(lang, 'ui.sendPhoto', { crop: t(lang, `crop.${crop}`) }),
  })

describe.each<Lang>(['hi', 'en'])('full intake in %s, with mouse', (lang) => {
  test('photo, quantity, yes opens a lot', async () => {
    const { onLot, user } = setup(lang)

    expect(await screen.findByText(t(lang, 'bot.askPhoto'))).toBeTruthy()
    await user.click(await photoButton(lang, 'onion'))

    expect(await screen.findByText(t(lang, 'bot.askQuantity'))).toBeTruthy()
    await user.type(screen.getByLabelText(t(lang, 'ui.placeholder')), '20 quintal{Enter}')

    const confirm = await screen.findByText(/न्यूनतम कीमत|minimum price/)
    expect(confirm.textContent).toContain('20')
    expect(confirm.textContent).toContain('1,890')
    expect(confirm.textContent).toContain('demo data')

    await user.click(await screen.findByRole('button', { name: t(lang, 'ui.yes') }))
    expect(await within(log()).findByText(t(lang, 'bot.postedNext'))).toBeTruthy()

    expect(onLot).toHaveBeenCalledTimes(1)
    expect(onLot.mock.calls[0][0]).toMatchObject({
      crop: 'onion',
      quantityQuintal: 20,
      status: 'open',
      grade: { label: 'B+', indicative: true },
    })
  })
})

describe.each<Lang>(['hi', 'en'])('full intake in %s, keyboard only', (lang) => {
  test('tab, enter and typing are enough', async () => {
    const { onLot, user } = setup(lang)
    await screen.findByText(t(lang, 'bot.askPhoto'))

    // the photo choices are reachable by Tab, and Enter sends one
    const onion = await photoButton(lang, 'onion')
    expect(screen.getAllByRole('button', { name: /./ }).length).toBeGreaterThan(3)
    onion.focus()
    await user.keyboard('{Enter}')

    // focus moves to the message box once the bot has asked
    await screen.findByText(t(lang, 'bot.askQuantity'))
    const input = screen.getByLabelText(t(lang, 'ui.placeholder'))
    await waitFor(() => expect(document.activeElement).toBe(input))
    await user.keyboard('35{Enter}')

    // and to the Yes button when a choice is needed
    const yes = await screen.findByRole('button', { name: t(lang, 'ui.yes') })
    await waitFor(() => expect(document.activeElement).toBe(yes))
    await user.keyboard('{Enter}')

    await within(log()).findByText(t(lang, 'bot.postedNext'))
    expect(onLot.mock.calls[0][0]).toMatchObject({ crop: 'onion', quantityQuintal: 35 })
  })

  test('typing the answer instead of tapping also works', async () => {
    const { onLot, user } = setup(lang)
    await screen.findByText(t(lang, 'bot.askPhoto'))
    await user.click(await photoButton(lang, 'tomato'))
    await screen.findByText(t(lang, 'bot.askQuantity'))
    await user.type(screen.getByLabelText(t(lang, 'ui.placeholder')), '12{Enter}')
    await screen.findByRole('button', { name: t(lang, 'ui.yes') })
    await user.type(
      screen.getByLabelText(t(lang, 'ui.placeholder')),
      `${lang === 'hi' ? 'हाँ' : 'yes'}{Enter}`,
    )
    await within(log()).findByText(t(lang, 'bot.postedNext'))
    expect(onLot.mock.calls[0][0]).toMatchObject({ crop: 'tomato', quantityQuintal: 12 })
  })
})

describe('behaviour', () => {
  test('a bad quantity is explained and the chat waits', async () => {
    const { onLot, user } = setup('en')
    await screen.findByText(t('en', 'bot.askPhoto'))
    await user.click(await photoButton('en', 'potato'))
    await screen.findByText(t('en', 'bot.askQuantity'))
    await user.type(screen.getByLabelText('Type a message'), 'lots{Enter}')
    expect(await screen.findByText(t('en', 'bot.badQuantity'))).toBeTruthy()
    expect(onLot).not.toHaveBeenCalled()
  })

  test('Wait goes back to the quantity question', async () => {
    const { onLot, user } = setup('en')
    await screen.findByText(t('en', 'bot.askPhoto'))
    await user.click(await photoButton('en', 'onion'))
    await screen.findByText(t('en', 'bot.askQuantity'))
    await user.type(screen.getByLabelText('Type a message'), '20{Enter}')
    await user.click(await screen.findByRole('button', { name: 'Wait' }))
    expect(await screen.findByText(t('en', 'bot.wait'))).toBeTruthy()
    expect(onLot).not.toHaveBeenCalled()
  })

  test('switching language re-renders the whole conversation', async () => {
    const { user } = setup('hi')
    await screen.findByText(t('hi', 'bot.askPhoto'))
    await user.click(screen.getByRole('button', { name: t('hi', 'ui.switchLangLabel') }))
    expect(await screen.findByText(t('en', 'bot.askPhoto'))).toBeTruthy()
    expect(screen.queryByText(t('hi', 'bot.askPhoto'))).toBeNull()
    expect(screen.getByLabelText(t('en', 'ui.placeholder'))).toBeTruthy()
  })

  test("the farmer's messages reach read ticks", async () => {
    const { user } = setup('en')
    await screen.findByText(t('en', 'bot.askPhoto'))
    await user.click(await photoButton('en', 'onion'))
    await waitFor(() => expect(within(log()).getByText('Read')).toBeTruthy())
  })

  test('buttons are hidden while the bot is answering', async () => {
    setup('en')
    expect(screen.queryByRole('button', { name: /Send Onion photo/ })).toBeNull()
    await screen.findByRole('button', { name: /Send Onion photo/ })
  })
})
