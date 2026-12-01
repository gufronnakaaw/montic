export const SESSION_COOKIE = "montic_session"
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30

export type SessionPayload = { uid: string; exp: number }

const encoder = new TextEncoder()

function toBase64Url(bytes: Uint8Array): string {
  let bin = ""
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const bin = atob(value.replace(/-/g, "+").replace(/_/g, "/"))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export function isSessionSecretConfigured() {
  return Boolean(process.env.MONTIC_SECRET_KEY)
}

async function hmacKey(): Promise<CryptoKey> {
  const secret = process.env.MONTIC_SECRET_KEY
  if (!secret) throw new Error("MONTIC_SECRET_KEY is not set. See .env.example.")
  return crypto.subtle.importKey("raw", encoder.encode(`session:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ])
}

export async function signSession(uid: string): Promise<string> {
  const payload: SessionPayload = { uid, exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE }
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)))
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(), encoder.encode(body)))
  return `${body}.${toBase64Url(sig)}`
}

export async function verifySession(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token || !isSessionSecretConfigured()) return null
  const [body, sig] = token.split(".")
  if (!body || !sig) return null
  try {
    const valid = await crypto.subtle.verify("HMAC", await hmacKey(), fromBase64Url(sig), encoder.encode(body))
    if (!valid) return null
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(body))) as Partial<SessionPayload>
    if (typeof payload.uid !== "string" || typeof payload.exp !== "number") return null
    if (payload.exp * 1000 <= Date.now()) return null
    return { uid: payload.uid, exp: payload.exp }
  } catch {
    return null
  }
}
