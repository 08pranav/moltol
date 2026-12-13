import type { WaConfig } from './config'

export interface ReplyButton {
  id: string
  title: string
}

/** Everything the bot needs from WhatsApp. A fake one stands in for it in tests. */
export interface Messenger {
  text(to: string, body: string): Promise<void>
  buttons(to: string, body: string, buttons: ReplyButton[], headerImageId?: string): Promise<void>
  /** Downloads an inbound photo. Media links expire after about 5 minutes. */
  downloadMedia(mediaId: string): Promise<{ bytes: ArrayBuffer; mime: string }>
  /** Uploads a photo to our number so it can be reused as a message header */
  uploadMedia(bytes: ArrayBuffer, mime: string): Promise<string>
}

const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1)}…`)

/** Graph API client for the WhatsApp Cloud API. Shapes follow Meta's documentation. */
export class GraphClient implements Messenger {
  private cfg: WaConfig
  private fetchImpl: typeof fetch
  constructor(cfg: WaConfig, fetchImpl: typeof fetch = fetch) {
    this.cfg = cfg
    this.fetchImpl = fetchImpl
  }

  private url(path: string) {
    return `https://graph.facebook.com/${this.cfg.graphVersion}/${path}`
  }
  private auth() {
    return { Authorization: `Bearer ${this.cfg.token}` }
  }

  private async why(res: Response): Promise<string> {
    try {
      const j = (await res.json()) as { error?: { code?: number; message?: string } }
      const e = j.error
      if (e)
        return `${res.status} code ${e.code ?? '?'}: ${String(e.message ?? '').replace(/\d{7,}/g, '••••')}`
    } catch {
      // not JSON: fall through to the bare status
    }
    return String(res.status)
  }

  private async post(body: unknown): Promise<void> {
    const res = await this.fetchImpl(this.url(`${this.cfg.phoneNumberId}/messages`), {
      method: 'POST',
      headers: { ...this.auth(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        ...(body as object),
      }),
    })
    if (!res.ok) throw new Error(`send failed: ${await this.why(res)}`)
  }

  text(to: string, body: string) {
    return this.post({ to, type: 'text', text: { body: clip(body, 4096) } })
  }

  buttons(to: string, body: string, buttons: ReplyButton[], headerImageId?: string) {
    return this.post({
      to,
      type: 'interactive',
      interactive: {
        type: 'button',
        ...(headerImageId ? { header: { type: 'image', image: { id: headerImageId } } } : {}),
        body: { text: clip(body, 1024) },
        action: {
          buttons: buttons.slice(0, 3).map((b) => ({
            type: 'reply',
            reply: { id: b.id.slice(0, 256), title: clip(b.title, 20) },
          })),
        },
      },
    })
  }

  async downloadMedia(mediaId: string) {
    const meta = await this.fetchImpl(
      this.url(`${mediaId}?phone_number_id=${this.cfg.phoneNumberId}`),
      { headers: this.auth() },
    )
    if (!meta.ok) throw new Error(`media lookup failed: ${await this.why(meta)}`)
    const info = (await meta.json()) as { url: string; mime_type: string }
    const file = await this.fetchImpl(info.url, { headers: this.auth() })
    if (!file.ok) throw new Error(`media download failed: ${await this.why(file)}`)
    return { bytes: await file.arrayBuffer(), mime: info.mime_type }
  }

  async uploadMedia(bytes: ArrayBuffer, mime: string) {
    const form = new FormData()
    form.append('messaging_product', 'whatsapp')
    form.append('file', new Blob([bytes], { type: mime }), 'lot.jpg')
    const res = await this.fetchImpl(this.url(`${this.cfg.phoneNumberId}/media`), {
      method: 'POST',
      headers: this.auth(),
      body: form,
    })
    if (!res.ok) throw new Error(`media upload failed: ${await this.why(res)}`)
    return ((await res.json()) as { id: string }).id
  }
}
