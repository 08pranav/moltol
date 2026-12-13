import { describe, expect, test } from 'vitest'
import { parseQuantity } from './quantity'

describe('parseQuantity', () => {
  test.each([
    ['20', 20],
    ['  20  ', 20],
    ['20 quintal', 20],
    ['20quintal', 20],
    ['20 Q', 20],
    ['२० क्विंटल', 20],
    ['२०', 20],
    ['20 क्विंटल', 20],
    ['12.5 q', 12.5],
    ['500 kg', 5],
    ['2500 किलो', 25],
    ['2 ton', 20],
    ['1 टन', 10],
    ['20.', 20],
  ])('reads %j as %s quintal', (text, quintal) => {
    expect(parseQuantity(text)).toEqual({ ok: true, quintal })
  })

  test.each([
    '',
    '   ',
    'abc',
    'twenty',
    '20 bags',
    'बीस',
    '-5',
    '1,000',
    '20 25',
    '2 0',
    '20 quintal onion',
  ])('does not guess at %j', (text) => {
    expect(parseQuantity(text)).toEqual({ ok: false, reason: 'invalid' })
  })

  test('zero is invalid', () => {
    expect(parseQuantity('0')).toEqual({ ok: false, reason: 'invalid' })
  })

  test('under one quintal is too little', () => {
    expect(parseQuantity('0.5')).toEqual({ ok: false, reason: 'too-little' })
    expect(parseQuantity('50 kg')).toEqual({ ok: false, reason: 'too-little' })
  })

  test('over 500 quintal is too much, 500 itself is fine', () => {
    expect(parseQuantity('501')).toEqual({ ok: false, reason: 'too-much' })
    expect(parseQuantity('600 q')).toEqual({ ok: false, reason: 'too-much' })
    expect(parseQuantity('500')).toEqual({ ok: true, quintal: 500 })
    expect(parseQuantity('1')).toEqual({ ok: true, quintal: 1 })
  })
})
