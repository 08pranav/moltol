import { waitUntil } from '@vercel/functions'
import { readConfig } from '../src/channels/whatsapp/config'
import { WhatsAppBot } from '../src/channels/whatsapp/flow'
import { GraphClient } from '../src/channels/whatsapp/graph'
import { createClient } from 'redis'
import {
  MemoryStore,
  RedisStore,
  UpstashStore,
  type RedisLike,
  type Store,
} from '../src/channels/whatsapp/store'
import { handleMessages, handleVerify } from '../src/channels/whatsapp/webhook'

// Entry for the Vercel function. `npm run build:api` bundles it into api/webhook.js.

const cfg = readConfig(process.env)
const log = (line: string) => console.log(line)

function makeStore(): Store {
  const url = process.env.KV_REST_API_URL
  const token = process.env.KV_REST_API_TOKEN
  if (url && token) return new UpstashStore(url, token)
  if (process.env.REDIS_URL) {
    const client = createClient({ url: process.env.REDIS_URL })
    client.on('error', (e: Error) => log(`redis: ${e.message}`))
    return new RedisStore(client as unknown as RedisLike)
  }
  log(
    'No Redis configured (KV_REST_API_URL or REDIS_URL): using memory, which a serverless function forgets',
  )
  return new MemoryStore()
}

let store: Store | null = null
const bot = () =>
  new WhatsAppBot({
    store: (store ??= makeStore()),
    msg: new GraphClient(cfg),
    cfg,
    now: Date.now,
    log,
  })

export function GET(request: Request): Response {
  return handleVerify(new URL(request.url), cfg)
}

export async function POST(request: Request): Promise<Response> {
  const raw = await request.text()
  return handleMessages(raw, request.headers.get('x-hub-signature-256'), {
    cfg,
    bot,
    defer: waitUntil,
    log,
  })
}
