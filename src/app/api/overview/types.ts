import type { TimeRange } from "@/lib/search-params"

export type Sample = {
  t: number
  value: number
}

export type OverviewDataSource = {
  id: string
  name: string
  url: string
  is_default: boolean
}

export type OverviewServerOption = {
  job: string
  instance: string
  name: string
  state: "up" | "down" | "unknown"
}

export type OverviewVariablesResponse = {
  data_source: OverviewDataSource | null
  servers: OverviewServerOption[]
  job: string | null
  instance: string | null
  error: string | null
}

export type DiskMountStat = {
  mount: string
  used_pct: number
  used_bytes: number
  size_bytes: number
}

export type OverviewStats = {
  cpu: {
    percent: number | null
    delta: number | null
    cores: number | null
    load1: number | null
    spark: Sample[]
  }
  memory: {
    percent: number | null
    delta: number | null
    used_bytes: number | null
    total_bytes: number | null
    spark: Sample[]
  }
  disk: {
    mount: string | null
    percent: number | null
    used_bytes: number | null
    size_bytes: number | null
    growth_bytes_per_day: number | null
    mounts: DiskMountStat[]
  }
  network: {
    bps: number | null
    rx_bps: number | null
    tx_bps: number | null
    device: string | null
    spark: Sample[]
  }
}

export type CpuModeSeries = { mode: string; samples: Sample[] }

export type OverviewMemory = {
  total_bytes: number | null
  used_bytes: number | null
  cached_bytes: number | null
  buffers_bytes: number | null
  free_bytes: number | null
  swap_used_bytes: number | null
  swap_total_bytes: number | null
  usage: Sample[]
}

export type OverviewNetwork = {
  device: string | null
  rx: Sample[]
  tx: Sample[]
  rx_current: number | null
  tx_current: number | null
  peak_rx: Sample | null
  query: string
}

export type TargetHealth = "up" | "slow" | "down"

export type OverviewTarget = {
  endpoint: string
  job: string
  health: TargetHealth
  last_scrape_sec: number | null
  duration_ms: number
  error: string | null
}

export type OverviewTargets = {
  items: OverviewTarget[]
  up: number
  down: number
  total: number
  prometheus_version: string | null
  scrape_interval: string | null
}

export type OverviewResponse = {
  data_source: OverviewDataSource | null
  job: string | null
  instance: string | null
  nodename: string | null
  instance_found: boolean
  range: TimeRange
  step: number
  start: number
  end: number
  stats: OverviewStats
  cpu_by_mode: { query: string; series: CpuModeSeries[] }
  memory: OverviewMemory & { query: string }
  network: OverviewNetwork
  targets: OverviewTargets
}
