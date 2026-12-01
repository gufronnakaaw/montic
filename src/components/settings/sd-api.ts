"use client"

import { useQuery } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api-client"

export type SdInfo = {
  base_url: string
  public_url_configured: boolean
  jobs: string[]
  database_configured: boolean
}

export const sdKeys = { info: ["sd-info"] as const }

export function useSdInfo() {
  return useQuery({
    queryKey: sdKeys.info,
    queryFn: () => apiFetch<SdInfo>("/api/sd"),
    staleTime: 60_000,
  })
}

export function sdSnippet(
  baseUrl: string,
  job: string,
  opts: { token?: string | null; module?: string; skipTls?: boolean; basicAuthUser?: string | null } = {},
) {
  const name = job || "<job>"
  const lines = [
    "scrape_configs:",
    `  - job_name: ${name}`,
    "    http_sd_configs:",
    `      - url: ${baseUrl.replace(/\/+$/, "")}/api/sd/${name}`,
    "        refresh_interval: 30s",
    "        authorization:",
    `          credentials: ${opts.token || "<MONTIC_TOKEN>"}`,
  ]
  if (job === "blackbox") {
    lines.push(
      "    metrics_path: /probe",
      "    params:",
      `      module: [${opts.module || "http_2xx"}]`,
      "    relabel_configs:",
      "      - source_labels: [__address__]",
      "        target_label: __param_target",
      "      - source_labels: [__param_target]",
      "        target_label: instance",
      "      - target_label: __address__",
      "        replacement: blackbox-exporter:9115",
    )
  }
  if (opts.skipTls) lines.push("    tls_config:", "      insecure_skip_verify: true")
  if (opts.basicAuthUser !== undefined && opts.basicAuthUser !== null) {
    lines.push("    basic_auth:", `      username: ${opts.basicAuthUser || "<username>"}`, "      password: <password>")
  }
  return lines.join("\n")
}
