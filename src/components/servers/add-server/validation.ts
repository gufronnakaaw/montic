export type LabelRow = { id: string; key: string; value: string }

export type ServerForm = {
  name: string
  scheme: "http" | "https"
  host: string
  port: string
  source: string
  interval: string
  labels: LabelRow[]
}

export type FieldErrors = {
  name?: string
  host?: string
  port?: string
  labels?: Record<string, string>
}

const SLUG = /^[a-z0-9]([a-z0-9._-]{0,61}[a-z0-9])?$/i
const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/
const HOSTNAME = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/i
const LABEL_KEY = /^[a-zA-Z_][a-zA-Z0-9_]*$/

export function validate(f: ServerForm): FieldErrors {
  const e: FieldErrors = {}
  const name = f.name.trim()
  if (!name) e.name = "Name is required."
  else if (!SLUG.test(name)) e.name = "Use letters, numbers, dots, dashes or underscores (e.g. prod-04)."

  const host = f.host.trim()
  if (!host) e.host = "Host or IP is required."
  else if (/^[\d.]+$/.test(host) ? !IPV4.test(host) : !HOSTNAME.test(host)) {
    e.host = "Enter a valid IPv4 address or hostname."
  }

  const port = f.port.trim()
  if (port && (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)) e.port = "Port must be 1–65535."

  const labels: Record<string, string> = {}
  for (const l of f.labels) {
    const k = l.key.trim()
    if (!k && !l.value.trim()) continue
    if (!k) labels[l.id] = "Label key is required."
    else if (!LABEL_KEY.test(k)) labels[l.id] = "Key may use letters, digits and underscores only."
    else if (f.labels.some((o) => o.id !== l.id && o.key.trim() === k)) labels[l.id] = "Duplicate key."
  }
  if (Object.keys(labels).length) e.labels = labels
  return e
}

export const isValid = (e: FieldErrors) => !e.name && !e.host && !e.port && !e.labels

export const activeLabels = (f: ServerForm) => f.labels.filter((l) => l.key.trim())

export const endpoint = (f: ServerForm) => (f.port.trim() ? `${f.host.trim()}:${f.port.trim()}` : f.host.trim())

export const NODE_PORT = "9100"
