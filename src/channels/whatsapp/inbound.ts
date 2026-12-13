/** One message from a person, reduced to what the bot cares about. */
export interface Inbound {
  id: string
  from: string
  kind: 'text' | 'image' | 'button'
  text?: string
  mediaId?: string
  buttonId?: string
}

interface RawMessage {
  id?: string
  from?: string
  type?: string
  text?: { body?: string }
  image?: { id?: string }
  interactive?: { type?: string; button_reply?: { id?: string } }
}

/**
 * Reads the webhook payload: entry[].changes[].value.messages[]. Anything unexpected
 * (statuses, stickers, voice notes, malformed JSON) is skipped, never thrown.
 */
export function parseInbound(payload: unknown): Inbound[] {
  const out: Inbound[] = []
  const entries = (payload as { entry?: unknown[] } | null)?.entry
  if (!Array.isArray(entries)) return out
  for (const entry of entries) {
    const changes = (entry as { changes?: unknown[] })?.changes
    if (!Array.isArray(changes)) continue
    for (const change of changes) {
      const messages = (change as { value?: { messages?: RawMessage[] } })?.value?.messages
      if (!Array.isArray(messages)) continue
      for (const m of messages) {
        if (!m?.id || !m.from) continue
        if (m.type === 'text' && typeof m.text?.body === 'string') {
          out.push({ id: m.id, from: m.from, kind: 'text', text: m.text.body })
        } else if (m.type === 'image' && m.image?.id) {
          out.push({ id: m.id, from: m.from, kind: 'image', mediaId: m.image.id })
        } else if (m.type === 'interactive' && m.interactive?.button_reply?.id) {
          out.push({
            id: m.id,
            from: m.from,
            kind: 'button',
            buttonId: m.interactive.button_reply.id,
          })
        }
      }
    }
  }
  return out
}
