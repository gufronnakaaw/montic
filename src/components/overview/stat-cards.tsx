import { ArrowUpDown, Cpu, HardDrive, MemoryStick, type LucideIcon } from "lucide-react"

import { Panel } from "@/components/montic/panel"
import { cn } from "@/lib/utils"
import type { OverviewStats, Sample } from "@/app/api/overview/types"
import { AreaSparkline } from "./area-sparkline"
import { bitsParts, formatBytes } from "./chart-utils"

export type StatTone = "pink" | "blue" | "violet" | "green"

export type DiskMount = { mount: string; usedPct: number }

export type StatCardData = {
  id: "cpu" | "memory" | "disk" | "network"
  title: string
  tone: StatTone
  delta: string
  value: string
  unit: string
  footnote: string
  spark?: Sample[]
  mounts?: DiskMount[]
}

const dash = "—"
const signed = (v: number, suffix: string) => {
  const r = Math.round(v * 10) / 10 || 0 // no "-0.0"
  return `${r >= 0 ? "+" : ""}${r.toFixed(1)}${suffix}`
}

export function buildStatCards(stats: OverviewStats): StatCardData[] {
  const { cpu, memory, disk, network } = stats
  const net = bitsParts(network.bps ?? 0)
  const rx = bitsParts(network.rx_bps ?? 0, network.bps ?? 0)
  const tx = bitsParts(network.tx_bps ?? 0, network.bps ?? 0)
  const growth = disk.growth_bytes_per_day
  return [
    {
      id: "cpu",
      title: "CPU usage",
      tone: "pink",
      delta: cpu.delta !== null ? signed(cpu.delta, "%") : "",
      value: cpu.percent !== null ? cpu.percent.toFixed(1) : dash,
      unit: "%",
      footnote: [
        cpu.cores !== null ? `${cpu.cores} ${cpu.cores === 1 ? "core" : "cores"}` : null,
        cpu.load1 !== null ? `load ${cpu.load1.toFixed(2)}` : null,
      ]
        .filter(Boolean)
        .join(" · "),
      spark: cpu.spark,
    },
    {
      id: "memory",
      title: "Memory",
      tone: "blue",
      delta: memory.delta !== null ? signed(memory.delta, "%") : "",
      value: memory.percent !== null ? memory.percent.toFixed(1) : dash,
      unit: "%",
      footnote:
        memory.used_bytes !== null && memory.total_bytes !== null
          ? `${formatBytes(memory.used_bytes)} of ${formatBytes(memory.total_bytes, 0)}`
          : "",
      spark: memory.spark,
    },
    {
      id: "disk",
      title: "Disk usage",
      tone: "violet",
      delta: growth !== null ? `${growth >= 0 ? "+" : ""}${formatBytes(growth)}/d` : "",
      value: disk.percent !== null ? disk.percent.toFixed(1) : dash,
      unit: "%",
      footnote:
        disk.used_bytes !== null && disk.size_bytes !== null
          ? `${formatBytes(disk.used_bytes, 0)} of ${formatBytes(disk.size_bytes, 0)}${disk.mount && disk.mount !== "/" ? ` · ${disk.mount}` : ""}`
          : "",
      mounts: disk.mounts.slice(0, 3).map((m) => ({ mount: m.mount, usedPct: m.used_pct })),
    },
    {
      id: "network",
      title: "Network",
      tone: "green",
      delta: network.device ?? "",
      value: network.bps !== null ? net.value : dash,
      unit: net.unit,
      footnote: network.bps !== null ? `↓ ${rx.value} rx · ↑ ${tx.value} tx` : "",
      spark: network.spark,
    },
  ]
}

const ICONS: Record<StatCardData["id"], LucideIcon> = {
  cpu: Cpu,
  memory: MemoryStick,
  disk: HardDrive,
  network: ArrowUpDown,
}

const TONE: Record<StatTone, { tile: string; text: string; color: string }> = {
  pink: { tile: "bg-pink/12 text-pink", text: "text-pink", color: "var(--montic-pink)" },
  blue: { tile: "bg-blue/12 text-blue", text: "text-blue", color: "var(--montic-blue)" },
  violet: { tile: "bg-violet/12 text-violet", text: "text-violet", color: "var(--montic-violet)" },
  green: { tile: "bg-green/12 text-green", text: "text-green", color: "var(--montic-green)" },
}

function MountBars({ mounts }: { mounts: DiskMount[] }) {
  return (
    <div className="mt-2 grid w-full grid-cols-[minmax(38px,auto)_1fr] items-center gap-x-1.5 sm:absolute sm:top-[57px] sm:right-[15px] sm:mt-0 sm:w-[min(124px,42%)]">
      {mounts.map((m) => (
        <div key={m.mount} className="contents">
          <span
            title={m.mount}
            className="block h-3 max-w-16 truncate font-mono text-[11px] leading-3 text-ink-3 sm:h-4 sm:leading-4"
          >
            {m.mount}
          </span>
          <span className="h-[3px] overflow-hidden rounded-full bg-[#262626]">
            <span
              className={cn("block h-full rounded-full", m.usedPct >= 80 ? "bg-yellow" : "bg-violet")}
              style={{ width: `${Math.min(100, m.usedPct)}%` }}
            />
          </span>
        </div>
      ))}
    </div>
  )
}

function StatCard({ card }: { card: StatCardData }) {
  const Icon = ICONS[card.id]
  const tone = TONE[card.tone]
  return (
    <Panel className="p-3 sm:px-[15px] sm:pt-4 sm:pb-[15px]">
      <div className="flex h-6 items-center gap-2 sm:h-7 sm:gap-2.5">
        <span
          className={cn("grid size-6 shrink-0 place-items-center rounded-md sm:size-7 sm:rounded-[7px]", tone.tile)}
        >
          <Icon className="size-3.5 sm:size-4" strokeWidth={1.75} />
        </span>
        <span className="truncate text-[13px] text-ink-2 sm:text-sm">{card.title}</span>
        <span className={cn("ml-auto hidden font-mono text-xs whitespace-nowrap sm:inline", tone.text)}>
          {card.delta}
        </span>
      </div>

      <div className="mt-2.5 flex items-baseline leading-7 sm:mt-[18px] sm:leading-[30px]">
        <span className="text-2xl font-semibold tracking-[-0.02em] text-ink tabular-nums sm:text-[30px]">
          {card.value}
        </span>
        <span className="ml-1 text-[13px] text-ink-3 sm:ml-1.5 sm:text-[15px]">{card.unit}</span>
        <span className={cn("ml-auto pl-2 font-mono text-[11px] whitespace-nowrap sm:hidden", tone.text)}>
          {card.delta}
        </span>
      </div>

      {card.mounts ? <MountBars mounts={card.mounts} /> : null}
      {card.spark ? (
        <AreaSparkline
          id={`card-${card.id}`}
          samples={card.spark}
          color={tone.color}
          fromOpacity={0.24}
          className="mt-2 block h-9 w-full sm:absolute sm:right-[15px] sm:bottom-8 sm:mt-0 sm:h-[42px] sm:w-[min(110px,40%)]"
        />
      ) : null}

      <p className="mt-2 min-h-4 truncate font-mono text-[11px] leading-4 text-ink-3 sm:mt-1 sm:text-[11.5px]">
        {card.footnote}
      </p>
    </Panel>
  )
}

export function StatCards({ stats }: { stats: OverviewStats }) {
  const cards = buildStatCards(stats)
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {cards.map((c) => (
        <StatCard key={c.id} card={c} />
      ))}
    </div>
  )
}
