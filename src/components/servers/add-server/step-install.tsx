"use client"

import * as React from "react"
import Link from "next/link"
import { ChevronRight, KeyRound, Loader2, Radio } from "lucide-react"

import { cn } from "@/lib/utils"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { errorMessage } from "@/components/data-sources/api"
import { sdSnippet, useSdInfo } from "@/components/settings/sd-api"
import { useCreateToken, useTokens } from "@/components/tokens/api"
import { TokenReveal } from "@/components/tokens/token-dialogs"
import { CodeBlock } from "./code-block"
import { NODE_PORT, activeLabels, endpoint, type ServerForm } from "./validation"

const VERSION = "1.8.2"
const TARBALL = `https://github.com/prometheus/node_exporter/releases/download/v${VERSION}/node_exporter-${VERSION}.linux-amd64.tar.gz`

function dockerCmd(port: string) {
  return `docker run -d --name node_exporter \\
  --restart unless-stopped \\
  --net host --pid host \\
  -v "/:/host:ro,rslave" \\
  quay.io/prometheus/node-exporter:latest \\
  --path.rootfs=/host \\
  --web.listen-address=":${port}"`
}

function systemdCmd(port: string) {
  return `# install
curl -fsSL ${TARBALL} | tar xz
sudo install -m 0755 node_exporter-*/node_exporter /usr/local/bin/
sudo useradd --system --no-create-home --shell /usr/sbin/nologin node_exporter

# service
sudo tee /etc/systemd/system/node_exporter.service >/dev/null <<'UNIT'
[Unit]
Description=Prometheus node_exporter
After=network-online.target

[Service]
User=node_exporter
ExecStart=/usr/local/bin/node_exporter --web.listen-address=:${port}
Restart=on-failure

[Install]
WantedBy=multi-user.target
UNIT

sudo systemctl daemon-reload
sudo systemctl enable --now node_exporter`
}

function binaryCmd(port: string) {
  return `curl -fsSL ${TARBALL} | tar xz
cd node_exporter-${VERSION}.linux-amd64
./node_exporter --web.listen-address=":${port}"`
}

function staticYaml(f: ServerForm) {
  const labels = activeLabels(f)
  const lines = [
    "scrape_configs:",
    "  - job_name: node",
    `    scrape_interval: ${f.interval}`,
    ...(f.scheme === "https" ? ["    scheme: https"] : []),
    "    static_configs:",
    `      - targets: ["${endpoint(f)}"]`,
  ]
  if (labels.length) {
    lines.push("        labels:")
    for (const l of labels) lines.push(`          ${l.key.trim()}: "${l.value.trim().replace(/"/g, '\\"')}"`)
  }
  return lines.join("\n")
}

const TABS = [
  { value: "docker", label: "Docker" },
  { value: "systemd", label: "systemd" },
  { value: "binary", label: "Binary" },
]

function ConnectPrometheus({
  token,
  onToken,
  onNavigate,
}: {
  token: string | null
  onToken: (t: string) => void
  onNavigate?: () => void
}) {
  const sd = useSdInfo()
  const tokens = useTokens()
  const create = useCreateToken()
  const active = (tokens.data?.tokens ?? []).filter((t) => t.scope === "service_discovery" && t.status === "active")
  const base = sd.data?.base_url ?? "https://montic.example.com"

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-line-2 p-3">
      <div className="flex items-start gap-2.5">
        <Radio className="mt-0.5 size-4 shrink-0 text-blue" />
        <div className="min-w-0 text-[12.5px] text-ink-2">
          <p className="text-[13px] text-ink">Connect Prometheus to montic (one time)</p>
          <p className="mt-1">
            montic serves your servers at <span className="font-mono text-ink">/api/sd/node</span> (http_sd). Add this job to{" "}
            <span className="font-mono text-ink">prometheus.yml</span> once and reload Prometheus; every server you add
            later is picked up automatically.{" "}
            {active.length && !token ? (
              <span className="text-ink-3">
                Skip it if your Prometheus already has this block ({active.length} active token
                {active.length === 1 ? "" : "s"}).
              </span>
            ) : null}
          </p>
        </div>
      </div>

      {token ? <TokenReveal token={token} /> : null}

      {sd.data ? (
        <CodeBlock code={sdSnippet(base, "node", { token })} label="Copy http_sd_configs YAML" />
      ) : (
        <div className="h-36 animate-pulse rounded-lg bg-surface-3/70" />
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {!token && tokens.data?.database_configured !== false ? (
          <button
            type="button"
            disabled={create.isPending}
            onClick={() =>
              create.mutate(
                { name: "prometheus (node)", scope: "service_discovery", expires_in_days: null },
                { onSuccess: (r) => onToken(r.plain_token) },
              )
            }
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-line-2 bg-surface-2 px-2.5 text-[12.5px] text-ink transition-colors hover:bg-surface-4 disabled:opacity-50"
          >
            {create.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <KeyRound className="size-3.5" />}
            Create token
          </button>
        ) : null}
        <Link
          href="/settings/tokens"
          onClick={onNavigate}
          className="text-[12.5px] text-ink-3 underline-offset-2 transition-colors hover:text-ink hover:underline"
        >
          Manage tokens in Settings ▸ API tokens
        </Link>
      </div>
      {create.isError ? <p className="text-[12px] text-red">{errorMessage(create.error)}</p> : null}
      {sd.data && !sd.data.public_url_configured ? (
        <p className="text-[11.5px] text-ink-3">
          The URL is this page&apos;s address. Set <span className="font-mono text-ink-2">MONTIC_PUBLIC_URL</span> if
          Prometheus reaches montic at a different address.
        </p>
      ) : null}
    </section>
  )
}

export function StepInstall({
  form,
  token,
  onToken,
  onNavigate,
}: {
  form: ServerForm
  token: string | null
  onToken: (t: string) => void
  onNavigate?: () => void
}) {
  const [open, setOpen] = React.useState(false)
  const proxied = !form.port.trim()
  const port = form.port.trim() || NODE_PORT
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {proxied ? (
        <p className="text-[13px] text-ink-2">
          Run node_exporter on <span className="font-mono text-ink">{form.host.trim()}</span>, then point your reverse
          proxy at port <span className="font-mono text-ink">{port}</span> so{" "}
          <span className="font-mono break-words text-ink">
            {form.scheme}://{form.host.trim()}/metrics
          </span>{" "}
          serves its metrics.
        </p>
      ) : (
        <p className="text-[13px] text-ink-2">
          Run node_exporter on <span className="font-mono text-ink">{form.host.trim()}</span> so it exposes metrics on
          port <span className="font-mono text-ink">{port}</span>.
        </p>
      )}

      <Tabs defaultValue="docker" className="min-w-0 flex-col gap-3">
        <TabsList className="h-9 w-fit rounded-lg border border-line-2 bg-surface-2 p-0.5">
          {TABS.map((t) => (
            <TabsTrigger
              key={t.value}
              value={t.value}
              className="h-full flex-none rounded-md px-3 text-[12.5px] data-active:border-transparent data-active:bg-surface-4 data-active:text-ink dark:data-active:border-transparent dark:data-active:bg-surface-4"
            >
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="docker">
          <CodeBlock code={dockerCmd(port)} label="Copy Docker command" />
        </TabsContent>
        <TabsContent value="systemd">
          <CodeBlock code={systemdCmd(port)} label="Copy systemd commands" />
        </TabsContent>
        <TabsContent value="binary">
          <CodeBlock code={binaryCmd(port)} label="Copy binary commands" />
        </TabsContent>
      </Tabs>

      <ConnectPrometheus token={token} onToken={onToken} onNavigate={onNavigate} />

      <p className="text-[12.5px] text-ink-3">
        {proxied ? (
          <>
            Keep port <span className="font-mono text-ink-2">{port}</span> closed to the public internet and let only the
            reverse proxy reach it.
          </>
        ) : (
          <>
            Open port <span className="font-mono text-ink-2">{port}</span> to the Prometheus server only, not to the
            public internet.
          </>
        )}
      </p>

      <div className="min-w-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="static-config"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-2 transition-colors hover:text-ink"
        >
          <ChevronRight className={cn("size-3.5 transition-transform", open && "rotate-90")} />
          Prefer static config?
        </button>
        {open ? (
          <div id="static-config" className="mt-2 flex flex-col gap-2">
            <p className="text-[12.5px] text-ink-3">Equivalent entry for your prometheus.yml if you skip http_sd:</p>
            <CodeBlock code={staticYaml(form)} label="Copy static_configs YAML" />
          </div>
        ) : null}
      </div>
    </div>
  )
}
