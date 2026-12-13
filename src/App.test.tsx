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

test('the home page is the role sign-in and each role opens its own view', () => {
  at('/')
  const { unmount } = render(<App />)
  expect(screen.getByText('Sign in and continue your work', { exact: false })).toBeTruthy()
  unmount()
  at('/spoke')
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Waiting to be graded' })).toBeTruthy()
})
