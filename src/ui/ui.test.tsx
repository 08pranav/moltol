import { readFileSync } from 'node:fs'
import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { formatClock, formatInr, MonoNumber, Timer } from './index'
import Styleguide from '../Styleguide'

const css = readFileSync('src/index.css', 'utf8')
const token = (name: string) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i'))![1]

function lum(hex: string) {
  const c = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
function ratio(a: string, b: string) {
  const [x, y] = [lum(token(a)), lum(token(b))].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

describe('contrast (WCAG AA, 4.5:1 for text)', () => {
  const pairs: [string, string][] = [
    ['ink', 'ground'],
    ['ink', 'card'],
    ['ink', 'sack'],
    ['ink', 'sack-lt'],
    ['muted', 'ground'],
    ['muted', 'card'],
    ['muted', 'sack-lt'],
    ['muted', 'onion-tint'],
    ['card', 'onion'],
    ['onion', 'ground'],
    ['onion', 'sack-lt'],
    ['onion', 'onion-tint'],
    ['ink', 'onion-tint'],
    ['card', 'live'],
    ['live', 'card'],
    ['alert', 'card'],
    ['alert', 'onion-tint'],
    ['ink', 'amber'],
  ]
  test.each(pairs)('%s on %s', (fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('format', () => {
  test('rupees use Indian grouping', () => expect(formatInr(1234567)).toBe('12,34,567'))
  test('clock clamps at zero', () => {
    expect(formatClock(1200)).toBe('20:00')
    expect(formatClock(-5)).toBe('00:00')
  })
})

describe('components', () => {
  test('demo number carries the demo label', () => {
    render(<MonoNumber value={2150} prefix="₹" demo />)
    expect(screen.getByText('demo data')).toBeTruthy()
  })
  test('timer closes at zero', () => {
    render(<Timer remaining={0} />)
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('Bidding closed')
  })
  test('styleguide shows Hindi text', () => {
    render(<Styleguide />)
    expect(screen.getAllByText(/क्विंटल/).length).toBeGreaterThan(0)
  })
})
