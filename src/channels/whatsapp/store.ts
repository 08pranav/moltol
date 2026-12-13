/** A tiny key-value store. Serverless functions keep nothing in memory, so state lives here. */
export interface Store {
  get<T>(key: string): Promise<T | null>
  set(key: string, value: unknown, ttlSeconds?: number): Promise<void>
  /** Adds one to a counter and returns the new value */
  incr(key: string): Promise<number>
  /** Sets the key only if it does not exist yet. Returns true when this call set it. */
  setNx(key: string, value: unknown, ttlSeconds: number): Promise<boolean>
  del(key: string): Promise<void>
  /** Deletes the key only if it still holds this value. Returns true when it deleted. */
  delIfEquals(key: string, value: unknown): Promise<boolean>
}

export class MemoryStore implements Store {
  private data = new Map<string, string>()
  async get<T>(key: string): Promise<T | null> {
    const v = this.data.get(key)
    return v === undefined ? null : (JSON.parse(v) as T)
  }
  async set(key: string, value: unknown): Promise<void> {
    this.data.set(key, JSON.stringify(value))
  }
  async incr(key: string): Promise<number> {
    const next = ((await this.get<number>(key)) ?? 0) + 1
    await this.set(key, next)
    return next
  }
  async setNx(key: string, value: unknown, ttlSeconds?: number): Promise<boolean> {
    void ttlSeconds // memory keys do not expire
    if (this.data.has(key)) return false
    this.data.set(key, JSON.stringify(value))
    return true
  }
  async del(key: string): Promise<void> {
    this.data.delete(key)
  }
  async delIfEquals(key: string, value: unknown): Promise<boolean> {
    if (this.data.get(key) !== JSON.stringify(value)) return false
    this.data.delete(key)
    return true
  }
}

/** Upstash Redis over its REST API (the Vercel integration sets KV_REST_API_URL and KV_REST_API_TOKEN). */
export class UpstashStore implements Store {
  private url: string
  private token: string
  private fetchImpl: typeof fetch
  constructor(url: string, token: string, fetchImpl: typeof fetch = fetch) {
    this.url = url
    this.token = token
    this.fetchImpl = fetchImpl
  }

  private async run(command: (string | number)[]): Promise<unknown> {
    const res = await this.fetchImpl(this.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    })
    if (!res.ok) throw new Error(`store request failed: ${res.status}`)
    return ((await res.json()) as { result: unknown }).result
  }

  async get<T>(key: string): Promise<T | null> {
    const v = await this.run(['GET', key])
    return v === null || v === undefined ? null : (JSON.parse(v as string) as T)
  }
  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    const cmd: (string | number)[] = ['SET', key, JSON.stringify(value)]
    if (ttlSeconds) cmd.push('EX', ttlSeconds)
    await this.run(cmd)
  }
  async incr(key: string): Promise<number> {
    return Number(await this.run(['INCR', key]))
  }
  async setNx(key: string, value: unknown, ttlSeconds: number): Promise<boolean> {
    return (await this.run(['SET', key, JSON.stringify(value), 'NX', 'EX', ttlSeconds])) === 'OK'
  }
  async del(key: string): Promise<void> {
    await this.run(['DEL', key])
  }
  async delIfEquals(key: string, value: unknown): Promise<boolean> {
    // one atomic step on the server: only the holder of the lock can release it
    const script =
      "if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0"
    return Number(await this.run(['EVAL', script, 1, key, JSON.stringify(value)])) === 1
  }
}

/** The few calls we use from a Redis client (node-redis fits this). */
export interface RedisLike {
  isOpen: boolean
  connect(): Promise<unknown>
  get(key: string): Promise<string | null>
  set(key: string, value: string, options?: { EX?: number; NX?: boolean }): Promise<string | null>
  incr(key: string): Promise<number>
  del(key: string): Promise<number>
  eval(script: string, options: { keys: string[]; arguments: string[] }): Promise<unknown>
}

/** Redis over a normal connection string (the Vercel Redis integration sets REDIS_URL). */
export class RedisStore implements Store {
  private client: RedisLike
  constructor(client: RedisLike) {
    this.client = client
  }

  private async ready(): Promise<RedisLike> {
    if (!this.client.isOpen) await this.client.connect()
    return this.client
  }

  async get<T>(key: string): Promise<T | null> {
    const v = await (await this.ready()).get(key)
    return v === null ? null : (JSON.parse(v) as T)
  }
  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    await (
      await this.ready()
    ).set(key, JSON.stringify(value), ttlSeconds ? { EX: ttlSeconds } : undefined)
  }
  async incr(key: string): Promise<number> {
    return Number(await (await this.ready()).incr(key))
  }
  async setNx(key: string, value: unknown, ttlSeconds: number): Promise<boolean> {
    return (
      (await (await this.ready()).set(key, JSON.stringify(value), { NX: true, EX: ttlSeconds })) ===
      'OK'
    )
  }
  async del(key: string): Promise<void> {
    await (await this.ready()).del(key)
  }
  async delIfEquals(key: string, value: unknown): Promise<boolean> {
    // one atomic step on the server: only the holder of the lock can release it
    const script =
      "if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0"
    const r = await (
      await this.ready()
    ).eval(script, { keys: [key], arguments: [JSON.stringify(value)] })
    return Number(r) === 1
  }
}
