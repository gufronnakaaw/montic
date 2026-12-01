"use client"

import * as React from "react"

import { Panel, PanelHeader } from "@/components/montic/panel"
import { FilterDropdown } from "@/components/montic/filter-dropdown"
import { Skeleton } from "@/components/montic/states"
import { CodeBlock } from "@/components/servers/add-server/code-block"
import { sdSnippet, useSdInfo } from "@/components/settings/sd-api"

export function SdSetupPanel() {
  const { data } = useSdInfo()
  const jobs = data?.jobs ?? ["node"]
  const [job, setJob] = React.useState("node")
  const current = jobs.includes(job) ? job : jobs[0]
  const base = data?.base_url ?? "https://montic.example.com"
  return (
    <Panel>
      <PanelHeader
        title="Connect Prometheus"
        query="Prometheus pulls the targets you add in montic from /api/sd/<job> (http_sd)"
        actions={
          <FilterDropdown
            size="md"
            label="job"
            heading="Job"
            options={jobs.map((j) => ({ value: j, label: j }))}
            value={current}
            onValueChange={setJob}
            mono
            align="end"
          />
        }
      />
      <div className="space-y-3 px-4 pt-3 pb-4">
        <p className="text-[12.5px] text-ink-3">
          Add one block per job to <span className="font-mono text-ink-2">prometheus.yml</span>, once, and reload
          Prometheus. Put a token from the list above in{" "}
          <span className="font-mono text-ink-2">authorization.credentials</span>.
        </p>
        {data ? (
          <CodeBlock code={sdSnippet(base, current)} label="Copy prometheus.yml snippet" />
        ) : (
          <Skeleton className="h-40 w-full" />
        )}
        {data && !data.public_url_configured ? (
          <p className="text-[12px] text-ink-3">
            The URL uses this page&apos;s address (<span className="font-mono text-ink-2">{data.base_url}</span>). Set{" "}
            <span className="font-mono text-ink-2">MONTIC_PUBLIC_URL</span> to the address Prometheus can reach montic at.
          </p>
        ) : null}
      </div>
    </Panel>
  )
}
