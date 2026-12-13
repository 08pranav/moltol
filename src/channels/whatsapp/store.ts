/** A tiny key-value store. Serverless functions keep nothing in memory, so state lives here. */
export interface Store {
  get<T>(key: string): Promise<T | null>
  set(key: string, value: unknown, ttlSeconds?: number): Promise<void>
  /** Adds one to a counter and returns the new value */
  incr(key: string): Promise<number>
  /** Sets the key only if it does not exist yet. Returns true when this call set it. */
  setNx(key: string, value: unknown, ttlSeconds: number): Promise<boolean>
  del(key: string): Promise<void>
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
}
