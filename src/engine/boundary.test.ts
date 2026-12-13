// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

const dir = 'src/engine'
const sources = readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))

/** Strip comments so prose about "the network" does not trip the scan. */
function code(file: string) {
  return readFileSync(join(dir, file), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '')
}

describe('engine stays pure', () => {
  test('there are engine sources to check', () => {
    expect(sources.length).toBeGreaterThan(5)
  })

  test.each(sources)('%s imports only from inside the engine', (file) => {
    const imports = [...code(file).matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1])
    for (const spec of imports) expect(spec.startsWith('./')).toBe(true)
  })

  test.each(sources)('%s uses no browser, network, storage or clock globals', (file) => {
    const banned =
      /\b(fetch|XMLHttpRequest|WebSocket|EventSource|window|document|navigator|localStorage|sessionStorage|process|require)\b|Date\.now|new Date|Math\.random|setTimeout|setInterval/
    expect(code(file)).not.toMatch(banned)
  })
})
