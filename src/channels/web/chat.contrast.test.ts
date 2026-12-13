import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'

const css = readFileSync('src/channels/web/chat.css', 'utf8')
const wa = (name: string) => css.match(new RegExp(`--wa-${name}:\\s*(#[0-9a-f]{6})`, 'i'))![1]
const WHITE = '#ffffff'

function lum(hex: string) {
  const c = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
function ratio(a: string, b: string) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

describe('chat colours (WCAG AA)', () => {
  const text: [string, string, string][] = [
    ['message text on bot bubble', wa('text'), wa('in')],
    ['message text on farmer bubble', wa('text'), wa('out')],
    ['time on bot bubble', wa('meta'), wa('in')],
    ['time on farmer bubble', wa('meta'), wa('out')],
    ['date chip on wallpaper', wa('meta'), WHITE],
    ['header text', WHITE, wa('head')],
    ['quick reply text', wa('action'), wa('chip')],
    ['placeholder', '#667781', WHITE],
  ]
  test.each(text)('%s is at least 4.5:1', (_name, fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5)
  })

  const graphics: [string, string, string][] = [
    ['read ticks on farmer bubble', wa('read'), wa('out')],
    ['send icon on its button', WHITE, wa('action')],
    ['focus ring on wallpaper', wa('head'), wa('bg')],
  ]
  test.each(graphics)('%s is at least 3:1', (_name, fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(3)
  })
})
