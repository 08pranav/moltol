import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import App from './App'

afterEach(() => {
  cleanup()
  window.history.pushState({}, '', '/')
})

const at = (path: string) => window.history.pushState({}, '', path)

test('renders the product name', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Moltol' })).toBeTruthy()
})

test('the old /preview address still opens the demo', () => {
  at('/preview')
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Moltol' })).toBeTruthy()
})

test('a trailing slash does not matter', async () => {
  at('/chat/')
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Farmer chat' })).toBeTruthy()
})

test.each(['/admin', '/api/secret', '/.env', '/chat/extra'])('%s is a 404', (path) => {
  at(path)
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Open the demo' }).getAttribute('href')).toBe('/')
})
