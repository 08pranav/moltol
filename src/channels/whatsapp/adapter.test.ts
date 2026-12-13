// @vitest-environment node
import { createHmac } from 'node:crypto'
import { describe, expect, test, vi } from 'vitest'
import { digits, readConfig } from './config'
import { hmacSha256Hex, verifySignature } from './crypto'
import { WhatsAppBot } from './flow'
import { GraphClient } from './graph'
import { parseInbound } from './inbound'
import { maskPhone } from './mask'
import { MemoryStore, RedisStore, UpstashStore } from './store'
import { handleMessages, handleVerify } from './webhook'

const SECRET = 'app-secret-for-tests'
const sign = (body: string) => `sha256=${createHmac('sha256', SECRET).update(body).digest('hex')}`

const baseEnv = {
  CHANNEL: 'whatsapp',
  WA_PHONE_NUMBER_ID: '555',
  WA_TOKEN: 'tok',
  WA_APP_SECRET: SECRET,
  WA_VERIFY_TOKEN: 'verify-me',
  ALLOWED_NUMBERS: '+91 90000 00001, 919000000002',
}

describe('config', () => {
  test('reads the env names, normalises numbers and defaults the window and version', () => {
    const c = readConfig(baseEnv)
    expect(c.enabled).toBe(true)
    expect([...c.allowed]).toEqual(['919000000001', '919000000002'])
    expect(c.windowMs).toBe(20 * 60_000)
    expect(c.graphVersion).toBe('v27.0')
  })
  test('the adapter is off unless CHANNEL=whatsapp', () => {
    expect(readConfig({}).enabled).toBe(false)
    expect(readConfig({ CHANNEL: 'web' }).enabled).toBe(false)
  })
  test('WINDOW_MINUTES and WA_GRAPH_VERSION can be set', () => {
    const c = readConfig({ ...baseEnv, WINDOW_MINUTES: '3', WA_GRAPH_VERSION: 'v99.0' })
    expect(c.windowMs).toBe(180_000)
    expect(c.graphVersion).toBe('v99.0')
  })
  test('digits strips everything else', () => expect(digits('+91 (900) 00-001')).toBe('9190000001'))
})

describe('signature', () => {
  test('accepts the right signature and rejects every wrong one', async () => {
    const body = '{"a":1}'
    expect(await verifySignature(body, sign(body), SECRET)).toBe(true)
    expect(await verifySignature(body + ' ', sign(body), SECRET)).toBe(false)
    expect(await verifySignature(body, sign(body), 'other-secret')).toBe(false)
    expect(await verifySignature(body, null, SECRET)).toBe(false)
    expect(await verifySignature(body, 'sha256=', SECRET)).toBe(false)
    expect(await verifySignature(body, sign(body).replace('sha256=', ''), SECRET)).toBe(false)
    expect(await verifySignature(body, sign(body), '')).toBe(false)
  })
  test('matches the documented HMAC-SHA256 over the raw body', async () => {
    expect(await hmacSha256Hex('k', 'm')).toBe(createHmac('sha256', 'k').update('m').digest('hex'))
  })
})

describe('mask', () => {
  test('keeps only the last two digits', () => {
    expect(maskPhone('919000000001')).toBe('••••••••01')
    expect(maskPhone('+91 90000 00001')).not.toContain('9000')
    expect(maskPhone('7')).toBe('••')
  })
})

describe('inbound parsing', () => {
  const wrap = (messages: unknown[]) => ({
    object: 'whatsapp_business_account',
    entry: [{ id: 'e', changes: [{ field: 'messages', value: { messages } }] }],
  })
  test('reads text, image and button replies', () => {
    const out = parseInbound(
      wrap([
        { id: 'a', from: '1', type: 'text', text: { body: 'hello' } },
        { id: 'b', from: '1', type: 'image', image: { id: 'media-9', mime_type: 'image/jpeg' } },
        {
          id: 'c',
          from: '1',
          type: 'interactive',
          interactive: { type: 'button_reply', button_reply: { id: 'yes', title: 'Yes' } },
        },
      ]),
    )
    expect(out).toEqual([
      { id: 'a', from: '1', kind: 'text', text: 'hello' },
      { id: 'b', from: '1', kind: 'image', mediaId: 'media-9' },
      { id: 'c', from: '1', kind: 'button', buttonId: 'yes' },
    ])
  })
  test('skips statuses, stickers and malformed input without throwing', () => {
    expect(parseInbound(null)).toEqual([])
    expect(parseInbound({})).toEqual([])
    expect(parseInbound({ entry: [{ changes: [{ value: { statuses: [{}] } }] }] })).toEqual([])
    expect(
      parseInbound(wrap([{ id: 'x', from: '1', type: 'sticker' }, { type: 'text' }, null])),
    ).toEqual([])
  })
})

describe('graph client request shapes', () => {
  const cfg = readConfig(baseEnv)
  function client(responses: Response[]) {
    const calls: { url: string; init?: RequestInit }[] = []
    const f = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init })
      return responses.shift() ?? new Response('{}', { status: 200 })
    })
    return { calls, c: new GraphClient(cfg, f as unknown as typeof fetch) }
  }

  test('text goes to /<version>/<phone id>/messages with the bearer token', async () => {
    const { c, calls } = client([new Response('{}')])
    await c.text('919000000001', 'hi')
    expect(calls[0].url).toBe('https://graph.facebook.com/v27.0/555/messages')
    expect((calls[0].init?.headers as Record<string, string>).Authorization).toBe('Bearer tok')
    expect(JSON.parse(calls[0].init?.body as string)).toEqual({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: '919000000001',
      type: 'text',
      text: { body: 'hi' },
    })
  })

  test('reply buttons use the documented interactive shape and limits', async () => {
    const { c, calls } = client([new Response('{}')])
    await c.buttons(
      '1',
      'x'.repeat(2000),
      [1, 2, 3, 4].map((n) => ({ id: `id${n}`, title: 'a title that is much too long' })),
      'media-7',
    )
    const body = JSON.parse(calls[0].init?.body as string)
    expect(body.type).toBe('interactive')
    expect(body.interactive.type).toBe('button')
    expect(body.interactive.header).toEqual({ type: 'image', image: { id: 'media-7' } })
    expect(body.interactive.body.text.length).toBeLessThanOrEqual(1024)
    expect(body.interactive.action.buttons).toHaveLength(3)
    expect(body.interactive.action.buttons[0]).toEqual({
      type: 'reply',
      reply: { id: 'id1', title: expect.any(String) },
    })
    expect(body.interactive.action.buttons[0].reply.title.length).toBeLessThanOrEqual(20)
  })

  test('media: look up the URL, then download it with the bearer token', async () => {
    const { c, calls } = client([
      new Response(JSON.stringify({ url: 'https://cdn.example/file', mime_type: 'image/jpeg' })),
      new Response(new Uint8Array([1, 2, 3])),
    ])
    const file = await c.downloadMedia('media-1')
    expect(calls[0].url).toBe('https://graph.facebook.com/v27.0/media-1?phone_number_id=555')
    expect(calls[1].url).toBe('https://cdn.example/file')
    expect((calls[1].init?.headers as Record<string, string>).Authorization).toBe('Bearer tok')
    expect(file.mime).toBe('image/jpeg')
    expect(file.bytes.byteLength).toBe(3)
  })

  test('media upload posts multipart to /<phone id>/media and returns the id', async () => {
    const { c, calls } = client([new Response(JSON.stringify({ id: 'up-1' }))])
    expect(await c.uploadMedia(new ArrayBuffer(2), 'image/jpeg')).toBe('up-1')
    expect(calls[0].url).toBe('https://graph.facebook.com/v27.0/555/media')
    const form = calls[0].init?.body as FormData
    expect(form.get('messaging_product')).toBe('whatsapp')
    expect(form.get('file')).toBeTruthy()
  })

  test('an error response throws, without leaking the token', async () => {
    const { c } = client([new Response('{}', { status: 401 })])
    await expect(c.text('1', 'x')).rejects.toThrow('send failed: 401')
    await c.text('1', 'x').catch((e: Error) => expect(e.message).not.toContain('tok'))
  })

  test("an error response carries Meta's code and reason, with long numbers masked", async () => {
    const body = JSON.stringify({
      error: { code: 131030, message: 'Recipient 919876543210 is not in the allowed list' },
    })
    const { c } = client([new Response(body, { status: 400 })])
    const err = await c.text('1', 'x').catch((e: Error) => e)
    expect((err as Error).message).toBe(
      'send failed: 400 code 131030: Recipient •••• is not in the allowed list',
    )
  })
})

describe('stores', () => {
  test('memory store round-trips JSON and counts', async () => {
    const s = new MemoryStore()
    await s.set('k', { a: [1, 2] })
    expect(await s.get('k')).toEqual({ a: [1, 2] })
    expect(await s.get('missing')).toBeNull()
    expect(await s.incr('n')).toBe(1)
    expect(await s.incr('n')).toBe(2)
  })
  test('upstash store speaks the REST command format', async () => {
    const seen: unknown[] = []
    const f = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const cmd = JSON.parse(init?.body as string) as string[]
      seen.push(cmd)
      return new Response(
        JSON.stringify({ result: cmd[0] === 'GET' ? '{"x":1}' : cmd[0] === 'INCR' ? 4 : 'OK' }),
      )
    })
    const s = new UpstashStore('https://kv.example', 'kvtok', f as unknown as typeof fetch)
    await s.set('a', { x: 1 }, 60)
    expect(await s.get('a')).toEqual({ x: 1 })
    expect(await s.incr('n')).toBe(4)
    expect(seen).toEqual([
      ['SET', 'a', '{"x":1}', 'EX', 60],
      ['GET', 'a'],
      ['INCR', 'n'],
    ])
    expect((f.mock.calls[0][1]?.headers as Record<string, string>).Authorization).toBe(
      'Bearer kvtok',
    )
  })
})

describe('webhook handlers', () => {
  const cfg = readConfig(baseEnv)
  const url = (q: string) => new URL(`https://x/api/webhook?${q}`)

  test('verification echoes the challenge only for the right token', async () => {
    const ok = handleVerify(
      url('hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=777'),
      cfg,
    )
    expect(ok.status).toBe(200)
    expect(await ok.text()).toBe('777')
    expect(
      handleVerify(url('hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=777'), cfg).status,
    ).toBe(403)
    expect(
      handleVerify(url('hub.mode=unsubscribe&hub.verify_token=verify-me&hub.challenge=777'), cfg)
        .status,
    ).toBe(403)
    expect(handleVerify(url('hub.mode=subscribe&hub.verify_token=verify-me'), cfg).status).toBe(403)
  })

  test('an empty verify token never matches, even with an empty query token', () => {
    const open = readConfig({ ...baseEnv, WA_VERIFY_TOKEN: '' })
    expect(
      handleVerify(url('hub.mode=subscribe&hub.verify_token=&hub.challenge=1'), open).status,
    ).toBe(403)
  })

  test('with CHANNEL off the endpoints say so', async () => {
    const off = readConfig({})
    expect(handleVerify(url('hub.mode=subscribe'), off).status).toBe(404)
    expect(
      (
        await handleMessages('{}', sign('{}'), {
          cfg: off,
          bot: () => null as never,
          defer: () => {},
        })
      ).status,
    ).toBe(404)
  })

  const payload = JSON.stringify({
    entry: [
      {
        changes: [
          {
            value: {
              messages: [{ id: 'w1', from: '919000000001', type: 'text', text: { body: 'hi' } }],
            },
          },
        ],
      },
    ],
  })

  function deps() {
    const deferred: Promise<unknown>[] = []
    const sent: string[] = []
    const msg = {
      text: async (to: string, body: string) => void sent.push(`${to}:${body}`),
      buttons: async () => {},
      downloadMedia: async () => ({ bytes: new ArrayBuffer(1), mime: 'image/jpeg' }),
      uploadMedia: async () => 'm',
    }
    const bot = new WhatsAppBot({ store: new MemoryStore(), msg, cfg, now: () => 1 })
    return {
      deferred,
      sent,
      d: { cfg, bot: () => bot, defer: (p: Promise<unknown>) => void deferred.push(p) },
    }
  }

  test('a bad or missing signature is refused and nothing is processed', async () => {
    const { d, deferred, sent } = deps()
    expect((await handleMessages(payload, 'sha256=bad', d)).status).toBe(401)
    expect((await handleMessages(payload, null, d)).status).toBe(401)
    expect(deferred).toHaveLength(0)
    expect(sent).toHaveLength(0)
  })

  test('a good signature gets 200 first and the work is deferred', async () => {
    const { d, deferred, sent } = deps()
    const res = await handleMessages(payload, sign(payload), d)
    expect(res.status).toBe(200)
    expect(sent).toHaveLength(0) // not yet: the reply comes after the response
    await Promise.all(deferred)
    expect(sent.length).toBeGreaterThan(0)
    expect(sent[0].startsWith('919000000001:')).toBe(true)
  })

  test('a signed but broken body is a 400', async () => {
    const { d } = deps()
    expect((await handleMessages('not json', sign('not json'), d)).status).toBe(400)
  })

  test('a status-only update is acknowledged and does nothing', async () => {
    const { d, deferred } = deps()
    const body = JSON.stringify({ entry: [{ changes: [{ value: { statuses: [{ id: 's' }] } }] }] })
    expect((await handleMessages(body, sign(body), d)).status).toBe(200)
    expect(deferred).toHaveLength(0)
  })

  test('one failing message does not stop the next and is logged masked', async () => {
    const logs: string[] = []
    const deferred: Promise<unknown>[] = []
    const calls: string[] = []
    const bot = {
      handle: async (m: { id: string; from: string }) => {
        calls.push(m.id)
        if (m.id === 'w1') throw new Error('boom')
      },
    } as unknown as WhatsAppBot
    const body = JSON.stringify({
      entry: [
        {
          changes: [
            {
              value: {
                messages: [
                  { id: 'w1', from: '919000000001', type: 'text', text: { body: 'a' } },
                  { id: 'w2', from: '919000000001', type: 'text', text: { body: 'b' } },
                ],
              },
            },
          ],
        },
      ],
    })
    await handleMessages(body, sign(body), {
      cfg,
      bot: () => bot,
      defer: (p) => void deferred.push(p),
      log: (l) => logs.push(l),
    })
    await Promise.all(deferred)
    expect(calls).toEqual(['w1', 'w2'])
    expect(logs.join('')).toContain('boom')
    expect(logs.join('')).not.toContain('919000000001')
  })
})

describe('store locks', () => {
  test('memory setNx sets once and del frees the key', async () => {
    const s = new MemoryStore()
    expect(await s.setNx('k', 1, 10)).toBe(true)
    expect(await s.setNx('k', 2, 10)).toBe(false)
    await s.del('k')
    expect(await s.setNx('k', 3, 10)).toBe(true)
  })
  test('upstash setNx uses SET NX EX and reads OK / null', async () => {
    const seen: unknown[] = []
    const results = ['OK', null]
    const f = vi.fn(async (_u: string | URL | Request, init?: RequestInit) => {
      seen.push(JSON.parse(init?.body as string))
      return new Response(JSON.stringify({ result: results.shift() }))
    })
    const s = new UpstashStore('https://kv.example', 't', f as unknown as typeof fetch)
    expect(await s.setNx('lock:a', 1, 10)).toBe(true)
    expect(await s.setNx('lock:a', 1, 10)).toBe(false)
    expect(seen[0]).toEqual(['SET', 'lock:a', '1', 'NX', 'EX', 10])
  })
})

describe('lock ownership', () => {
  test('only the holder of the token can release a lock', async () => {
    const s = new MemoryStore()
    await s.setNx('lock:a', 'token-1', 30)
    expect(await s.delIfEquals('lock:a', 'token-2')).toBe(false)
    expect(await s.setNx('lock:a', 'token-3', 30)).toBe(false)
    expect(await s.delIfEquals('lock:a', 'token-1')).toBe(true)
    expect(await s.setNx('lock:a', 'token-3', 30)).toBe(true)
  })
  test('upstash release is one atomic compare-and-delete script', async () => {
    const seen: unknown[][] = []
    const f = vi.fn(async (_u: string | URL | Request, init?: RequestInit) => {
      seen.push(JSON.parse(init?.body as string))
      return new Response(JSON.stringify({ result: 1 }))
    })
    const s = new UpstashStore('https://kv.example', 't', f as unknown as typeof fetch)
    expect(await s.delIfEquals('lock:a', 'tok')).toBe(true)
    expect(seen[0][0]).toBe('EVAL')
    expect(String(seen[0][1])).toContain("redis.call('GET',KEYS[1])==ARGV[1]")
    expect(seen[0].slice(2)).toEqual([1, 'lock:a', '"tok"'])
  })
})

describe('redis store', () => {
  function fake() {
    const data = new Map<string, string>()
    const calls: string[] = []
    const client = {
      isOpen: false,
      async connect() {
        client.isOpen = true
        calls.push('connect')
      },
      async get(k: string) {
        return data.get(k) ?? null
      },
      async set(k: string, v: string, o?: { EX?: number; NX?: boolean }) {
        if (o?.NX && data.has(k)) return null
        data.set(k, v)
        calls.push(`set ${k}${o?.EX ? ` EX${o.EX}` : ''}${o?.NX ? ' NX' : ''}`)
        return 'OK'
      },
      async incr(k: string) {
        const n = Number(data.get(k) ?? 0) + 1
        data.set(k, String(n))
        return n
      },
      async del(k: string) {
        return data.delete(k) ? 1 : 0
      },
      async eval(_s: string, o: { keys: string[]; arguments: string[] }) {
        if (data.get(o.keys[0]) === o.arguments[0]) {
          data.delete(o.keys[0])
          return 1
        }
        return 0
      },
    }
    return { client, calls }
  }
  test('connects once on first use, round-trips JSON and counts', async () => {
    const { client, calls } = fake()
    const s = new RedisStore(client)
    await s.set('a', { x: 1 }, 60)
    expect(await s.get('a')).toEqual({ x: 1 })
    expect(await s.get('nope')).toBeNull()
    expect(await s.incr('n')).toBe(1)
    expect(await s.incr('n')).toBe(2)
    expect(calls.filter((c) => c === 'connect')).toHaveLength(1)
    expect(calls).toContain('set a EX60')
  })
  test('locks: set-if-absent, and release only with the matching token', async () => {
    const s = new RedisStore(fake().client)
    expect(await s.setNx('lock:a', 'tok1', 30)).toBe(true)
    expect(await s.setNx('lock:a', 'tok2', 30)).toBe(false)
    expect(await s.delIfEquals('lock:a', 'tok2')).toBe(false)
    expect(await s.delIfEquals('lock:a', 'tok1')).toBe(true)
    expect(await s.setNx('lock:a', 'tok3', 30)).toBe(true)
  })
})
