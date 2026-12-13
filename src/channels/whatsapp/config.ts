export interface WaConfig {
  /** The adapter only answers when CHANNEL=whatsapp. The web chat never depends on it. */
  enabled: boolean
  phoneNumberId: string
  token: string
  appSecret: string
  verifyToken: string
  /** Digits only, as WhatsApp sends them */
  allowed: Set<string>
  windowMs: number
  graphVersion: string
  hubName: string
}

type Env = Record<string, string | undefined>

export const digits = (s: string) => s.replace(/\D/g, '')

export function readConfig(env: Env): WaConfig {
  const minutes = Number(env.WINDOW_MINUTES)
  return {
    enabled: env.CHANNEL === 'whatsapp',
    phoneNumberId: env.WA_PHONE_NUMBER_ID ?? '',
    token: env.WA_TOKEN ?? '',
    appSecret: env.WA_APP_SECRET ?? '',
    verifyToken: env.WA_VERIFY_TOKEN ?? '',
    allowed: new Set(
      (env.ALLOWED_NUMBERS ?? '')
        .split(',')
        .map(digits)
        .filter((n) => n.length > 0),
    ),
    windowMs: minutes > 0 ? Math.round(minutes * 60_000) : 20 * 60_000,
    graphVersion: env.WA_GRAPH_VERSION || 'v27.0',
    hubName: 'Demo Hub N-2',
  }
}
