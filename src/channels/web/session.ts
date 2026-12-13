import {
  DEMO_BUYERS,
  DEMO_MANDI,
  MINUTE,
  createClock,
  engineTime,
  farmerAccept,
  placeBid,
  speedFor,
  tick,
  topBid,
  type Buyer,
  type DemoClock,
  type Lot,
  type PayTerm,
  type Result,
} from '../../engine'
import {
  DEFAULT_SEED,
  buildScript,
  scriptedAmount,
  scriptedTerms,
  type ScriptedBid,
} from '../../data/script'

/** The person using the buyer dashboard */
export const YOU: Buyer = {
  id: 'buyer-you',
  alias: 'You',
  role: 'buyer',
  badges: ['verified', 'deposit-held'],
}

/** A 20 minute window plays in 90 seconds */
export const DEMO_SPEED = speedFor(20 * MINUTE, 90_000)

export interface SessionOptions {
  speed?: number
  /** Competing buyers follow a seeded script. Off for tests that drive bids by hand. */
  script?: boolean
  seed?: number
  tickMs?: number
  /** Real time in ms. Injectable for tests. */
  realNow?: () => number
}

type Listener = () => void

/**
 * One live lot shared by the farmer chat and the buyer dashboard.
 * Holds no UI. Every change goes through the engine, then listeners are told.
 */
export class DemoSession {
  readonly buyers: Buyer[] = [...DEMO_BUYERS, YOU]
  speed: number

  private clock: DemoClock
  private lot: Lot | null = null
  private plan: ScriptedBid[] = []
  private cursor = 0
  private lastNow = 0
  private timer: ReturnType<typeof setInterval> | null = null
  private readonly listeners = new Set<Listener>()
  private readonly clockListeners = new Set<Listener>()
  private readonly realNow: () => number
  private readonly opts: Required<Omit<SessionOptions, 'realNow'>>

  constructor(options: SessionOptions = {}) {
    this.realNow = options.realNow ?? Date.now
    this.opts = {
      speed: options.speed ?? DEMO_SPEED,
      script: options.script ?? true,
      seed: options.seed ?? DEFAULT_SEED,
      tickMs: options.tickMs ?? 100,
    }
    this.speed = this.opts.speed
    this.clock = createClock(this.speed, this.realNow())
    this.lastNow = this.now()
  }

  /** Change the speed without a jump in engine time. */
  setSpeed(speed: number): void {
    const at = this.now()
    this.clock = createClock(speed, this.realNow(), at)
    this.speed = speed
    this.emit()
  }

  /** Engine time in ms */
  now = (): number => engineTime(this.clock, this.realNow())

  getLot = (): Lot | null => this.lot
  getNow = (): number => this.lastNow

  subscribe = (l: Listener): (() => void) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }
  subscribeClock = (l: Listener): (() => void) => {
    this.clockListeners.add(l)
    return () => this.clockListeners.delete(l)
  }

  start(): void {
    if (this.timer !== null) return
    this.timer = setInterval(() => this.step(), this.opts.tickMs)
  }
  stop(): void {
    if (this.timer !== null) clearInterval(this.timer)
    this.timer = null
  }

  /** Back to an empty session. The clock keeps running. */
  reset(): void {
    this.lot = null
    this.plan = []
    this.cursor = 0
    this.emit()
  }

  /** The chat created and opened a lot. Competing buyers start from its opening time. */
  openLot(lot: Lot): void {
    this.lot = lot
    this.cursor = 0
    this.plan = this.opts.script
      ? buildScript({
          seed: this.opts.seed,
          windowMs: lot.windowMs,
          buyerCount: DEMO_BUYERS.length,
          extensionWindowMs: lot.rules.extensionWindowMs,
        })
      : []
    this.emit()
  }

  /** A bid from the dashboard (or anyone). Listeners hear about it before this returns. */
  bid(buyerId: string, amount: number, terms?: PayTerm): Result {
    if (!this.lot) return { ok: false, reason: 'not-open', lot: null }
    const r = placeBid(this.lot, buyerId, amount, this.now(), terms)
    this.commit(r.lot)
    return r
  }

  /** Take a lot the chat already changed (the farmer's accepted sale). */
  adopt(lot: Lot): void {
    this.commit(lot)
  }

  /** The farmer said yes in the chat. */
  accept(): Result {
    if (!this.lot) return { ok: false, reason: 'not-open', lot: null }
    const r = farmerAccept(this.lot, this.now())
    this.commit(r.lot)
    return r
  }

  private commit(next: Lot | null): void {
    if (next && next !== this.lot) {
      this.lot = next
      this.emit()
    }
  }

  private emit(): void {
    this.listeners.forEach((l) => l())
  }

  /** One tick: close the lot if its time is up, play any scripted bids that are due. */
  private step(): void {
    const now = this.now()
    this.lastNow = now
    if (this.lot && this.lot.status === 'open') {
      this.commit(tick(this.lot, now))
      this.playDueBids(now)
    }
    this.clockListeners.forEach((l) => l())
  }

  private playDueBids(now: number): void {
    while (this.lot && this.lot.status === 'open' && this.cursor < this.plan.length) {
      const sb = this.plan[this.cursor]
      const opensAt = this.lot.opensAt as number
      const at = opensAt + sb.at
      if (at > now) return
      this.cursor += 1

      const top = topBid(this.lot)
      const pool = DEMO_BUYERS
      let idx = sb.buyerIndex % pool.length
      if (top && pool[idx].id === top.buyerId) idx = (idx + 1) % pool.length
      const amount = scriptedAmount(this.lot, sb, DEMO_MANDI.pricePerQuintal[this.lot.crop])
      const r = placeBid(this.lot, pool[idx].id, amount, at, scriptedTerms(this.cursor + idx))
      if (r.ok) this.commit(r.lot)
    }
  }
}
