import type { ReactNode } from "react"

import { LegendSwatch, Panel, PanelHeader } from "@/components/montic/panel"
import type { CpuModeSeries, OverviewNetwork } from "@/app/api/overview/types"
import { bitsParts } from "./chart-utils"
import { CpuModeChart } from "./cpu-mode-chart"
import { NetworkChart } from "./network-chart"
import { PanelMenu } from "./panel-menu"

function LegendItem({ swatch, children }: { swatch: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 text-[13px] text-ink-2">
      <LegendSwatch className={swatch} />
      {children}
    </span>
  )
}

export function CpuModePanel({
  series,
  query,
  start,
  end,
}: {
  series: CpuModeSeries[]
  query: string
  start: number
  end: number
}) {
  return (
    <Panel className="flex h-[322px] flex-col sm:h-[298px]">
      <PanelHeader
        title="CPU usage by mode"
        actions={
          <div className="-my-1 -mr-1.5 flex items-center">
            <div className="mr-3 hidden items-center gap-3.5 sm:flex">
              <LegendItem swatch="bg-pink">user</LegendItem>
              <LegendItem swatch="bg-blue">system</LegendItem>
              <LegendItem swatch="bg-yellow">iowait</LegendItem>
            </div>
            <PanelMenu query={query} />
          </div>
        }
      />
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 px-4 pt-2 sm:hidden">
        <LegendItem swatch="bg-pink">user</LegendItem>
        <LegendItem swatch="bg-blue">system</LegendItem>
        <LegendItem swatch="bg-yellow">iowait</LegendItem>
      </div>
      <div className="relative min-h-0 flex-1">
        <CpuModeChart series={series} start={start} end={end} />
      </div>
    </Panel>
  )
}

const dash = "—"

export function NetworkTrafficPanel({
  network,
  start,
  end,
}: {
  network: OverviewNetwork
  start: number
  end: number
}) {
  const rx = network.rx_current ?? 0
  const tx = network.tx_current ?? 0
  const rxText = bitsParts(rx, Math.max(rx, tx))
  const txText = bitsParts(tx, Math.max(rx, tx))
  const short = rxText.unit.replace("b/s", "")
  return (
    <Panel className="flex h-[368px] flex-col">
      <PanelHeader
        title="Network traffic"
        actions={
          <div className="-my-1 -mr-1.5 flex items-center">
            <div className="mr-3 flex items-center gap-2.5 font-mono text-[12.5px] leading-5 text-ink-2">
              <span className="inline-flex items-center gap-2">
                <LegendSwatch className="bg-green" />
                rx {network.rx_current !== null ? `${rxText.value}${short}` : dash}
              </span>
              <span className="inline-flex items-center gap-2">
                <LegendSwatch className="bg-violet" />
                tx {network.tx_current !== null ? `${txText.value}${short}` : dash}
              </span>
            </div>
            <PanelMenu query={network.query} />
          </div>
        }
      />
      <div className="relative min-h-0 flex-1">
        <NetworkChart rx={network.rx} tx={network.tx} peak={network.peak_rx} start={start} end={end} />
      </div>
    </Panel>
  )
}
