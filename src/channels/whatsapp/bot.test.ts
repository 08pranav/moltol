// @vitest-environment node
import { beforeEach, describe, expect, test } from 'vitest'
import { WhatsAppBot } from './flow'
import { readConfig } from './config'
import type { Messenger, ReplyButton } from './graph'
import type { Inbound } from './inbound'
import { MemoryStore } from './store'

const FARMER = '919000000001'
const BUYER1 = '919000000002'
const BUYER2 = '919000000003'
const STRANGER = '919000000099'

interface Sent {
  to: string
  body: string
  buttons?: ReplyButton[]
  image?: string
}

class FakeMessenger implements Messenger {
  sent: Sent[] = []
  failDownload = false
  async text(to: string, body: string) {
    this.sent.push({ to, body })
  }
  async buttons(to: string, body: string, buttons: ReplyButton[], image?: string) {
    this.sent.push({ to, body, buttons, image })
  }
  async downloadMedia() {
    if (this.failDownload) throw new Error('expired')
    return { bytes: new ArrayBuffer(4), mime: 'image/jpeg' }
  }
  async uploadMedia() {
    return 'media-uploaded-1'
  }
  to(phone: string) {
    return this.sent.filter((s) => s.to === phone)
  }
  last(phone: string) {
    return this.to(phone).at(-1)
  }
}

let msgSeq = 0
const text = (from: string, body: string): Inbound => ({
  id: `m${++msgSeq}`,
  from,
  kind: 'text',
  text: body,
})
const tap = (from: string, buttonId: string): Inbound => ({
  id: `m${++msgSeq}`,
  from,
  kind: 'button',
  buttonId,
})
const photo = (from: string): Inbound => ({
  id: `m${++msgSeq}`,
  from,
  kind: 'image',
  mediaId: 'inbound-1',
})

let clock = 1_000_000
let msg: FakeMessenger
let bot: WhatsAppBot
let logs: string[]

beforeEach(() => {
  clock = 1_000_000
  msg = new FakeMessenger()
  logs = []
  const cfg = readConfig({
    CHANNEL: 'whatsapp',
    ALLOWED_NUMBERS: `${FARMER}, ${BUYER1},${BUYER2}`,
    WINDOW_MINUTES: '5',
  })
  bot = new WhatsAppBot({
    store: new MemoryStore(),
    msg,
    cfg,
    now: () => clock,
    log: (l) => logs.push(l),
  })
})

async function farmerPostsLot() {
  await bot.handle(text(BUYER1, 'JOIN onion'))
  await bot.handle(text(BUYER2, 'JOIN onion'))
  await bot.handle(photo(FARMER))
  await bot.handle(tap(FARMER, 'crop:onion'))
  await bot.handle(text(FARMER, '20 quintal'))
  await bot.handle(tap(FARMER, 'yes'))
}

describe('allowlist and basics', () => {
  test('a number that is not on the allowlist gets no reply and is logged masked', async () => {
    await bot.handle(text(STRANGER, 'hello'))
    expect(msg.sent).toHaveLength(0)
    expect(logs.join('\n')).toContain('••99')
    expect(logs.join('\n')).not.toContain(STRANGER)
  })

  test('a first message from a test phone gets a greeting in Hindi', async () => {
    await bot.handle(text(FARMER, 'hi'))
    expect(msg.to(FARMER).length).toBeGreaterThanOrEqual(2)
    expect(msg.to(FARMER)[0].body).toContain('मोलतोल')
  })

  test('the same message delivered twice is handled once', async () => {
    const m = text(FARMER, 'hi')
    await bot.handle(m)
    const n = msg.sent.length
    await bot.handle(m)
    expect(msg.sent).toHaveLength(n)
  })

  test('JOIN with no crop explains how to join', async () => {
    await bot.handle(text(BUYER1, 'JOIN'))
    expect(msg.last(BUYER1)?.body).toContain('JOIN onion')
  })

  test('language words switch the reply language', async () => {
    await bot.handle(text(FARMER, 'English'))
    expect(msg.last(FARMER)?.body).toBe('online')
  })
})

describe('farmer intake', () => {
  test('a photo asks which crop, with three buttons', async () => {
    await bot.handle(photo(FARMER))
    const ask = msg.last(FARMER)!
    expect(ask.buttons?.map((b) => b.id)).toEqual(['crop:onion', 'crop:tomato', 'crop:potato'])
    expect(ask.buttons!.every((b) => b.title.length <= 20)).toBe(true)
  })

  test('crop, then quantity, then a confirmation with Yes and Wait', async () => {
    await bot.handle(photo(FARMER))
    await bot.handle(tap(FARMER, 'crop:onion'))
    expect(msg.last(FARMER)?.body).toContain('क्विंटल')
    await bot.handle(text(FARMER, 'lots'))
    expect(msg.last(FARMER)?.body).toBeTruthy()
    await bot.handle(text(FARMER, '20'))
    const confirm = msg.last(FARMER)!
    expect(confirm.buttons?.map((b) => b.id)).toEqual(['yes', 'wait'])
    expect(confirm.body).toContain('₹1,890')
  })

  test('a failed photo download tells the farmer and leaves no half-state', async () => {
    msg.failDownload = true
    await bot.handle(photo(FARMER))
    expect(msg.last(FARMER)?.body).toContain('गड़बड़')
    msg.failDownload = false
    await bot.handle(photo(FARMER))
    expect(msg.last(FARMER)?.buttons).toBeTruthy()
  })
})

describe('a lot from photo to sale, matching the web chat', () => {
  test('opening a lot alerts the buyers who joined, with the photo and a bid button', async () => {
    await farmerPostsLot()
    for (const b of [BUYER1, BUYER2]) {
      const alert = msg.to(b).find((s) => s.buttons?.[0].id.startsWith('bid:'))!
      expect(alert.body).toContain('New lot: Onion, 20 quintal')
      expect(alert.body).toContain('(demo data)')
      expect(alert.image).toBe('media-uploaded-1')
      expect(alert.buttons![0].title).toBe('Bid ₹1,840')
    }
    // the farmer is told the lot is posted
    expect(msg.to(FARMER).some((s) => s.body.includes('20'))).toBe(true)
  })

  test('buyers never get the reserve price', async () => {
    await farmerPostsLot()
    const all = [...msg.to(BUYER1), ...msg.to(BUYER2)].map((s) => s.body).join('\n')
    expect(all).not.toContain('1,890')
  })

  test('bids, outbid alerts, farmer sees the top bid only, Yes sells', async () => {
    await farmerPostsLot()
    const bidId = msg.to(BUYER1).find((s) => s.buttons)!.buttons![0].id

    await bot.handle(tap(BUYER1, bidId)) // 1840
    expect(msg.last(BUYER1)?.body).toContain('₹1,840')
    // below the minimum price: the farmer is told, with no Yes button
    expect(msg.last(FARMER)?.buttons).toBeUndefined()
    expect(msg.last(FARMER)?.body).toContain('₹1,840')

    await bot.handle(tap(BUYER2, bidId)) // 1850
    const outbid = msg.last(BUYER1)!
    expect(outbid.body).toContain('₹1,850')
    expect(outbid.buttons![0].title).toBe('Bid ₹1,860')

    // keep going until the minimum is met
    let turn = 0
    while (!msg.last(FARMER)?.buttons) {
      const who = turn++ % 2 === 0 ? BUYER1 : BUYER2
      await bot.handle(tap(who, bidId))
      expect(turn).toBeLessThan(30)
    }
    const ask = msg.last(FARMER)!
    expect(ask.buttons?.map((b) => b.id)).toEqual(['yes', 'wait'])
    const topText = ask.body.match(/₹([\d,]+)/)![1]
    expect(Number(topText.replace(/,/g, ''))).toBeGreaterThanOrEqual(1890)

    await bot.handle(tap(FARMER, 'yes'))
    const farmerMsgs = msg
      .to(FARMER)
      .slice(-2)
      .map((s) => s.body)
    expect(farmerMsgs[0]).toContain(`₹${topText}`)
    expect(farmerMsgs[1]).toContain('Demo Hub N-2')
    expect(farmerMsgs[1]).toContain('कल सुबह 7:00 से 9:00')

    const winnerMsgs = [...msg.to(BUYER1), ...msg.to(BUYER2)].filter((s) =>
      s.body.startsWith('You won!'),
    )
    expect(winnerMsgs).toHaveLength(1)
    expect(winnerMsgs[0].body).toContain(`₹${topText}`)
    const closed = [...msg.to(BUYER1), ...msg.to(BUYER2)].filter(
      (s) => s.body === 'This lot is closed.',
    )
    expect(closed).toHaveLength(1)
  })

  test('the farmer never sees who is bidding', async () => {
    await farmerPostsLot()
    const bidId = msg.to(BUYER1).find((s) => s.buttons)!.buttons![0].id
    await bot.handle(tap(BUYER1, bidId))
    await bot.handle(tap(BUYER2, bidId))
    const farmerText = msg
      .to(FARMER)
      .map((s) => s.body)
      .join('\n')
    expect(farmerText).not.toMatch(/wa-|9190000000|Buyer/)
  })

  test('typing BID with an amount works too', async () => {
    await farmerPostsLot()
    await bot.handle(text(BUYER1, 'bid 1900'))
    expect(msg.last(BUYER1)?.body).toContain('₹1,900')
    expect(msg.last(FARMER)?.buttons?.map((b) => b.id)).toEqual(['yes', 'wait'])
  })

  test('a buyer cannot bid on their own lot', async () => {
    await bot.handle(text(FARMER, 'JOIN onion'))
    await bot.handle(photo(FARMER))
    await bot.handle(tap(FARMER, 'crop:onion'))
    await bot.handle(text(FARMER, '20'))
    await bot.handle(tap(FARMER, 'yes'))
    expect(msg.to(FARMER).some((s) => s.buttons?.[0]?.id.startsWith('bid:'))).toBe(false)
  })

  test('Yes with no bids says so and the lot stays open', async () => {
    await farmerPostsLot()
    await bot.handle(tap(FARMER, 'yes'))
    expect(msg.last(FARMER)?.body).toContain('कोई बोली')
    await bot.handle(text(BUYER1, 'bid 1900'))
    expect(msg.last(BUYER1)?.body).toContain('₹1,900')
  })

  test('STOP ends the alerts', async () => {
    await bot.handle(text(BUYER2, 'JOIN onion'))
    await bot.handle(text(BUYER2, 'STOP'))
    const before = msg.to(BUYER2).length
    await bot.handle(photo(FARMER))
    await bot.handle(tap(FARMER, 'crop:onion'))
    await bot.handle(text(FARMER, '20'))
    await bot.handle(tap(FARMER, 'yes'))
    expect(msg.to(BUYER2)).toHaveLength(before)
  })
})

describe('closing without a sale', () => {
  test('when the window ends, everyone is told and a late bid is refused', async () => {
    await farmerPostsLot()
    const bidId = msg.to(BUYER1).find((s) => s.buttons)!.buttons![0].id
    await bot.handle(tap(BUYER1, bidId))
    clock += 6 * 60_000
    await bot.handle(text(BUYER2, 'hello')) // any message closes finished windows
    expect(msg.to(FARMER).some((s) => s.body.includes('समय पूरा'))).toBe(true)
    expect(msg.to(BUYER1).some((s) => s.body === 'This lot is closed.')).toBe(true)
    await bot.handle(tap(BUYER2, bidId))
    expect(msg.last(BUYER2)?.body).toBe('This lot is closed.')
  })

  test('a lot with no bids ends with a plain message and the farmer can post again', async () => {
    await farmerPostsLot()
    clock += 6 * 60_000
    await bot.handle(text(BUYER1, 'hi'))
    expect(msg.to(FARMER).some((s) => s.body.includes('कोई बोली नहीं आई'))).toBe(true)
    await bot.handle(photo(FARMER))
    expect(msg.last(FARMER)?.buttons?.[0].id).toBe('crop:onion')
  })
})

describe('logs', () => {
  test('no full phone number reaches the log', async () => {
    await bot.handle(text(STRANGER, 'x'))
    msg.failDownload = true
    await bot.handle(photo(FARMER))
    expect(logs.join('\n')).not.toMatch(/9190000000\d\d/)
  })
})

describe('overlapping webhook calls', () => {
  test('two bids at the same moment both land, one after the other', async () => {
    await farmerPostsLot()
    const bidId = msg.to(BUYER1).find((s) => s.buttons)!.buttons![0].id
    await Promise.all([bot.handle(tap(BUYER1, bidId)), bot.handle(tap(BUYER2, bidId))])
    const amounts = msg
      .to(FARMER)
      .map((s) => s.body.match(/₹([\d,]+)/)?.[1])
      .filter(Boolean)
    expect(amounts).toContain('1,840')
    expect(amounts).toContain('1,850')
    // the loser of the race was outbid, not silently dropped
    const outbid = [...msg.to(BUYER1), ...msg.to(BUYER2)].filter((s) =>
      s.body.startsWith('Someone bid'),
    )
    expect(outbid).toHaveLength(1)
  })

  test('the same message arriving twice at once is handled once', async () => {
    const m = text(FARMER, 'hi')
    await Promise.all([bot.handle(m), bot.handle(m), bot.handle(m)])
    const greetings = msg.to(FARMER).filter((s) => s.body.includes('मोलतोल'))
    expect(greetings).toHaveLength(1)
  })

  test('a lock is released even when the work fails', async () => {
    await farmerPostsLot()
    const store = new MemoryStore()
    const failing = new WhatsAppBot({
      store,
      msg,
      cfg: readConfig({ CHANNEL: 'whatsapp', ALLOWED_NUMBERS: BUYER1 }),
      now: () => clock,
    })
    // a lot that does not exist leaves no lock behind
    await failing.handle(text(BUYER1, 'bid 1900'))
    expect(await store.get('lock:lot:')).toBeNull()
  })
})

describe('typed bid limits', () => {
  test('too many digits is not a bid command', async () => {
    await farmerPostsLot()
    const before = msg.to(BUYER1).length
    await bot.handle(text(BUYER1, 'bid 99999999999999'))
    const reply = msg.to(BUYER1).slice(before)
    expect(reply.some((s) => s.body.includes('₹99'))).toBe(false)
  })

  test('an absurd amount is refused with the allowed maximum', async () => {
    await farmerPostsLot()
    await bot.handle(text(BUYER1, 'bid 9000000'))
    expect(msg.last(BUYER1)?.body).toBe('That bid is not valid. Bid up to ₹6,300.')
    // the lot is untouched: the next ordinary bid is still the opening bid
    await bot.handle(text(BUYER2, 'bid 1900'))
    expect(msg.last(FARMER)?.body).toContain('₹1,900')
  })

  test('the largest allowed bid goes through', async () => {
    await farmerPostsLot()
    await bot.handle(text(BUYER1, 'bid 6300'))
    expect(msg.last(BUYER1)?.body).toContain('₹6,300')
  })
})

class FlakyStore extends MemoryStore {
  failUserReads = 0
  override async get<T>(key: string): Promise<T | null> {
    if (key.startsWith('user:') && this.failUserReads > 0) {
      this.failUserReads -= 1
      throw new Error('store unavailable')
    }
    return super.get<T>(key)
  }
}

function botWith(store: MemoryStore, messenger: Messenger = msg, lock = { tries: 3, waitMs: 5 }) {
  const cfg = readConfig({
    CHANNEL: 'whatsapp',
    ALLOWED_NUMBERS: `${FARMER},${BUYER1},${BUYER2}`,
    WINDOW_MINUTES: '5',
  })
  return new WhatsAppBot({ store, msg: messenger, cfg, now: () => clock, lock })
}

describe('locks under contention', () => {
  test('messages are sent after the lot lock is released, not while it is held', async () => {
    const store = new MemoryStore()
    const heldWhileSending: boolean[] = []
    const watching: Messenger = {
      text: async (to, body) => {
        msg.sent.push({ to, body })
        heldWhileSending.push((await store.get('lock:lot:wa-1')) !== null)
      },
      buttons: async (to, body, buttons, image) => {
        msg.sent.push({ to, body, buttons, image })
        heldWhileSending.push((await store.get('lock:lot:wa-1')) !== null)
      },
      downloadMedia: msg.downloadMedia.bind(msg),
      uploadMedia: msg.uploadMedia.bind(msg),
    }
    bot = botWith(store, watching)
    await farmerPostsLot()
    const bidId = msg.to(BUYER1).find((s) => s.buttons)!.buttons![0].id
    heldWhileSending.length = 0
    await bot.handle(tap(BUYER1, bidId))
    await bot.handle(tap(BUYER2, bidId))
    expect(heldWhileSending.length).toBeGreaterThan(3)
    expect(heldWhileSending.every((held) => !held)).toBe(true)
  })

  test('a lock held by someone else is waited for, then the bid goes through', async () => {
    const store = new MemoryStore()
    bot = botWith(store, msg, { tries: 50, waitMs: 5 })
    await farmerPostsLot()
    const bidId = msg.to(BUYER1).find((s) => s.buttons)!.buttons![0].id
    await store.setNx('lock:lot:wa-1', 'someone-else', 30)
    const pending = bot.handle(tap(BUYER1, bidId))
    await new Promise((r) => setTimeout(r, 30))
    await store.del('lock:lot:wa-1')
    await pending
    expect(msg.last(BUYER1)?.body).toContain('₹1,840')
  })

  test('a bid that cannot get the lock tells the buyer to try again and loses nothing', async () => {
    const store = new MemoryStore()
    bot = botWith(store)
    await farmerPostsLot()
    const bidId = msg.to(BUYER1).find((s) => s.buttons)!.buttons![0].id
    await store.setNx('lock:lot:wa-1', 'stuck', 30)
    await bot.handle(tap(BUYER1, bidId))
    expect(msg.last(BUYER1)?.body).toBe('Something went wrong. Please try again.')
    await store.del('lock:lot:wa-1')
    await bot.handle(tap(BUYER1, bidId))
    expect(msg.last(BUYER1)?.body).toContain('₹1,840')
  })

  test('the sweep skips a busy lot instead of failing the message', async () => {
    const store = new MemoryStore()
    bot = botWith(store)
    await farmerPostsLot()
    await store.setNx('lock:lot:wa-1', 'busy', 30)
    clock += 6 * 60_000
    await bot.handle(text(BUYER2, 'JOIN potato'))
    expect(msg.last(BUYER2)?.body).toContain('Potato')
    await store.del('lock:lot:wa-1')
    await bot.handle(text(BUYER2, 'hello'))
    expect(
      msg.to(FARMER).some((s) => s.body.includes('समय पूरा') || s.body.includes('कोई बोली नहीं आई')),
    ).toBe(true)
  })

  test('a message that fails is forgotten, so handling it again works', async () => {
    const store = new FlakyStore()
    bot = botWith(store)
    const m = text(FARMER, 'hi')
    store.failUserReads = 1
    await expect(bot.handle(m)).rejects.toThrow('store unavailable')
    expect(msg.to(FARMER)).toHaveLength(0)
    await bot.handle(m)
    expect(msg.to(FARMER).length).toBeGreaterThan(0)
  })
})
