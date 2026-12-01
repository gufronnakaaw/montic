import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"

const PREFIX = "v1"

function key(): Buffer {
  const raw = process.env.MONTIC_SECRET_KEY
  if (!raw) {
    throw new Error(
      "MONTIC_SECRET_KEY is not set. It is required to store passwords or tokens. See .env.example.",
    )
  }
  return createHash("sha256").update(raw).digest()
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", key(), iv)
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()])
  const tag = cipher.getAuthTag()
  return [PREFIX, iv.toString("base64"), tag.toString("base64"), data.toString("base64")].join(":")
}

export function decryptSecret(stored: string): string {
  const [prefix, iv, tag, data] = stored.split(":")
  if (prefix !== PREFIX || !iv || !tag || !data) throw new Error("Unrecognised encrypted secret format")
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"))
  decipher.setAuthTag(Buffer.from(tag, "base64"))
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8")
}

export function encryptOptional(value: string | null | undefined): string | null {
  return value ? encryptSecret(value) : null
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex")
}

export function generateToken(prefix: string): string {
  return `${prefix}_${randomBytes(24).toString("base64url")}`
}
