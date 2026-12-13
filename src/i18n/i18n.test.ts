import { describe, expect, test } from 'vitest'
import { LANGS, strings, t, type Lang, type MessageKey } from './index'

const keys = Object.keys(strings.hi) as MessageKey[]
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
const devanagari = /[ऀ-ॿ]/

describe('string table', () => {
  test('has both languages', () => {
    expect([...LANGS].sort()).toEqual(['en', 'hi', 'mr'])
  })

  test('every key exists in every language (no missing, no extra)', () => {
    for (const lang of LANGS) {
      expect(Object.keys(strings[lang]).sort(), `keys of ${lang}`).toEqual([...keys].sort())
    }
  })

  test.each(keys)('%s is filled in for both languages', (key) => {
    for (const lang of LANGS) expect(strings[lang][key].trim(), `${key} in ${lang}`).not.toBe('')
  })

  test.each(keys)('%s uses the same placeholders in both languages', (key) => {
    expect(placeholders(strings.en[key])).toEqual(placeholders(strings.hi[key]))
  })

  test('English strings contain no Devanagari, so nothing is left untranslated', () => {
    for (const key of keys) {
      const en = strings.en[key]
      // the language switch label names Hindi on purpose
      if (key === 'ui.switchLang' || key === 'ui.switchLangLabel') continue
      expect(en, key).not.toMatch(devanagari)
    }
  })

  test('Hindi strings are written in Devanagari', () => {
    for (const key of keys) {
      if (key === 'ui.switchLang' || key === 'ui.switchLangLabel') continue
      if (key.startsWith('bot.') || key.startsWith('crop.') || key.startsWith('ui.')) {
        expect(strings.hi[key], key).toMatch(devanagari)
      }
    }
  })
})

describe('t()', () => {
  test.each(LANGS)('fills placeholders in %s', (lang: Lang) => {
    const out = t(lang, 'bot.posted', { minutes: 20 })
    expect(out).toContain('20')
    expect(out).not.toContain('{')
  })

  test('leaves an unfilled placeholder visible rather than printing undefined', () => {
    expect(t('en', 'ui.sendPhoto')).toBe('Send {crop} photo')
  })
})
