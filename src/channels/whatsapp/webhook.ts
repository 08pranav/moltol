import type { WaConfig } from './config'
import { verifySignature } from './crypto'
import type { WhatsAppBot } from './flow'
import { parseInbound } from './inbound'
import { maskPhone } from './mask'

const text = (body: string, status: number) =>
  new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })

/** GET /api/webhook: Meta's one-time check that we own the endpoint. */
export function handleVerify(url: URL, cfg: WaConfig): Response {
  if (!cfg.enabled) return text('channel off', 404)
  const mode = url.searchParams.get('hub.mode')
  const token = url.searchParams.get('hub.verify_token')
  const challenge = url.searchParams.get('hub.challenge')
  if (mode === 'subscribe' && cfg.verifyToken !== '' && token === cfg.verifyToken && challenge) {
    return text(challenge, 200)
  }
  return text('forbidden', 403)
}

export interface PostDeps {
  cfg: WaConfig
  bot: () => WhatsAppBot
  /** Keeps the function alive for work that continues after the response (Vercel's waitUntil) */
  defer: (work: Promise<unknown>) => void
  log?: (line: string) => void
}

/**
 * POST /api/webhook: checks the signature on the raw body, answers 200 at once and
 * handles the messages afterwards, so Meta never waits on us and does not retry.
 */
export async function handleMessages(
  raw: string,
  signature: string | null,
  deps: PostDeps,
): Promise<Response> {
  if (!deps.cfg.enabled) return text('channel off', 404)
  if (!(await verifySignature(raw, signature, deps.cfg.appSecret)))
    return text('bad signature', 401)

  let payload: unknown
  try {
    payload = JSON.parse(raw)
  } catch {
    return text('bad json', 400)
  }

  const inbound = parseInbound(payload)
  if (inbound.length > 0) {
    deps.defer(
      (async () => {
        const bot = deps.bot()
        // one at a time and in order, so a person's messages cannot overtake each other
        for (const m of inbound) {
          try {
            await bot.handle(m)
          } catch (e) {
            deps.log?.(
              `handling a message from ${maskPhone(m.from)} failed: ${(e as Error).message}`,
            )
          }
        }
      })(),
    )
  }
  return text('ok', 200)
}
