
import type {
  OverviewResponse,
  OverviewTarget,
  OverviewVariablesResponse,
  Sample,
} from "@/app/api/overview/types"
import type { TimeRange } from "@/lib/search-params"
import { stepForRange } from "@/lib/time-range"

const RANGE_START = Date.UTC(2026, 10, 29, 14, 0, 0) / 1000
const RANGE_END = RANGE_START + 60 * 60

const GiB = 1024 ** 3
const Mbit = 1_000_000

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Keyframe = readonly [number, number]

function interpolate(keys: readonly Keyframe[], x: number): number {
  if (x <= keys[0][0]) return keys[0][1]
  const last = keys[keys.length - 1]
  if (x >= last[0]) return last[1]
  let i = 0
  while (keys[i + 1][0] < x) i++
  const [x0, y0] = keys[i]
  const [x1, y1] = keys[i + 1]
  const slope = (a: number) => {
    const prev = keys[Math.max(0, a - 1)]
    const next = keys[Math.min(keys.length - 1, a + 1)]
    const s = (next[1] - prev[1]) / (next[0] - prev[0])
    const l = a > 0 ? keys[a][1] - keys[a - 1][1] : 0
    const r = a < keys.length - 1 ? keys[a + 1][1] - keys[a][1] : 0
    return l * r < 0 ? 0 : s
  }
  const h = x1 - x0
  const u = (x - x0) / h
  const m0 = slope(i) * h
  const m1 = slope(i + 1) * h
  const u2 = u * u
  const u3 = u2 * u
  return (
    (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * m1
  )
}

function generate(
  keys: readonly Keyframe[],
  { stepSec, jitter = 0, seed = 1, scale = 1, min = 0 }: {
    stepSec: number
    jitter?: number
    seed?: number
    scale?: number
    min?: number
  },
): Sample[] {
  const rand = mulberry32(seed)
  const out: Sample[] = []
  for (let t = RANGE_START; t <= RANGE_END; t += stepSec) {
    const minute = (t - RANGE_START) / 60
    const noise = jitter ? (rand() - 0.5) * 2 * jitter : 0
    const v = Math.max(min, interpolate(keys, minute) + noise)
    out.push({ t, value: Math.round(v * scale * 1000) / 1000 })
  }
  return out
}

const at = (minute: number) => RANGE_START + minute * 60
const pin = (samples: Sample[], minute: number, value: number) =>
  samples.map((s) => (s.t === at(minute) ? { ...s, value } : s))

const cpuSpark = generate(
  [
    [0, 31], [4, 26.2], [9.5, 35], [13.6, 34.4], [30, 34.4], [34, 32.8], [36.8, 28.4],
    [40.9, 24.4], [45, 26.2], [49.1, 36.1], [53.2, 34.4], [55.9, 37.2], [60, 42.8],
  ],
  { stepSec: 60, jitter: 0.25, seed: 11 },
)

const memorySpark = generate(
  [
    [0, 60.2], [4.1, 62], [8.2, 62.2], [12.3, 62.8], [15, 62.2], [19.1, 63.2], [23.2, 64.5],
    [25.9, 63.8], [28.6, 63.4], [31.4, 64.4], [34.1, 64], [38.2, 65.8], [40.9, 65],
    [43.6, 64.5], [47.2, 66], [50.5, 65.4], [55.9, 68.3], [60, 68.1],
  ],
  { stepSec: 60, jitter: 0.12, seed: 12 },
)

const cpuByMode = {
  user: pin(
    generate(
      [
        [0, 27.6], [2.8, 34.8], [5.2, 32], [7.8, 32.8], [10, 37], [12.5, 36.8], [15.1, 36],
        [18.2, 39], [20.3, 38.7], [22.9, 37.3], [25.5, 37.9], [28.1, 37], [30, 37], [32.2, 32.5],
        [33.8, 42], [35.5, 50], [37.9, 58], [39, 59], [40, 57], [41.6, 47.6], [43.3, 36],
        [45, 29], [47.6, 27.6], [50, 29.3], [52.4, 28], [54.4, 24], [55.8, 24], [58, 25.6],
        [60, 28],
      ],
      { stepSec: 30, jitter: 0.25, seed: 21 },
    ),
    40,
    57,
  ),
  system: pin(
    generate(
      [
        [0, 12], [5, 13], [10, 15], [15, 13], [17.5, 14.5], [20, 12], [25, 11], [28, 10.5],
        [30, 9.5], [33, 11], [35.5, 16], [38, 16.5], [40, 17], [42, 15], [43.5, 16.5], [46, 12],
        [49, 12.5], [54, 12.5], [57, 15], [60, 12],
      ],
      { stepSec: 30, jitter: 0.15, seed: 22 },
    ),
    40,
    17,
  ),
  iowait: pin(
    generate(
      [
        [0, 4], [5, 4], [7.5, 5], [10, 4], [15, 3.5], [20, 3.5], [25, 4], [28, 4], [30, 4.5],
        [33, 3.5], [35.5, 6], [37.5, 12], [39, 14.5], [40, 13], [41.5, 8], [43, 4], [45, 4.5],
        [50, 4], [54, 4.5], [55.5, 5], [57, 4], [60, 4.5],
      ],
      { stepSec: 30, jitter: 0.1, seed: 23 },
    ),
    40,
    13,
  ),
}

const memoryUsage = generate(
  [
    [0, 10.82], [4.7, 11.47], [7.2, 11.41], [9.8, 11.7], [13.1, 11.88], [17.4, 12.35],
    [21.2, 12.65], [24.9, 12], [28.3, 12.47], [32.1, 11.77], [35.1, 11.94], [38.4, 11.65],
    [42.2, 11.3], [45.2, 11.94], [46.9, 11.65], [49.8, 11], [52.3, 11.18], [55.3, 11],
    [56.5, 10.59], [60, 10.9],
  ],
  { stepSec: 60, jitter: 0.03, seed: 31, scale: 100 / 16 },
)

const rx = pin(
  generate(
    [
      [0, 88], [2.2, 91], [5.2, 86.5], [7.6, 95.6], [10.2, 112], [12.3, 101], [15, 108],
      [17, 113], [18.8, 107], [20.3, 99], [22.7, 112], [24.7, 108], [27.1, 105], [30, 97],
      [32.4, 83.5], [34.8, 68], [37.5, 58.7], [40.1, 67], [42.5, 65], [44.6, 51], [46.3, 77],
      [48, 109], [49, 117], [50, 108], [51, 97], [52.5, 68], [55.5, 63], [57.9, 67], [60, 77],
    ],
    { stepSec: 30, jitter: 0.4, seed: 41, scale: Mbit },
  ),
  49,
  117 * Mbit,
)
const tx = generate(
  [
    [0, 49.5], [2.2, 46], [5.2, 52], [8.8, 44], [11.7, 41], [14.7, 45], [17.6, 40], [20, 32],
    [23, 33], [24.7, 33], [27.4, 22], [29.8, 28.4], [32.1, 24], [34.8, 31], [37.2, 35],
    [40.1, 42], [42.5, 47], [45.5, 45], [48.4, 47.7], [51.4, 45], [53.1, 46], [54.9, 50.5],
    [57.3, 46], [60, 43],
  ],
  { stepSec: 30, jitter: 0.3, seed: 42, scale: Mbit },
)
const networkSpark = generate(
  [
    [0, 70.8], [2.4, 67.2], [6.5, 85.2], [10.5, 112.2], [13.2, 106.8], [15.9, 123],
    [19.5, 134.7], [22.7, 127.5], [26.8, 129.3], [30.8, 105], [36.2, 79.8], [40.3, 61.8],
    [44.3, 73.5], [48.4, 79.8], [52.4, 105], [55.1, 121.2], [60, 127.5],
  ],
  { stepSec: 60, jitter: 0.6, seed: 13, scale: Mbit },
)

const targets: OverviewTarget[] = [
  { endpoint: "prod-01:9100", job: "node", health: "up", last_scrape_sec: 2, duration_ms: 12, error: null },
  { endpoint: "prod-02:9100", job: "node", health: "up", last_scrape_sec: 4, duration_ms: 15, error: null },
  { endpoint: "db-primary:9187", job: "postgres", health: "up", last_scrape_sec: 1, duration_ms: 48, error: null },
  { endpoint: "edge-lb:9113", job: "nginx", health: "slow", last_scrape_sec: 9, duration_ms: 230, error: null },
  { endpoint: "k8s-prod:8080", job: "kube-state", health: "up", last_scrape_sec: 3, duration_ms: 31, error: null },
  { endpoint: "localhost:9090", job: "prometheus", health: "up", last_scrape_sec: 6, duration_ms: 8, error: null },
]

const DEMO_DS = { id: "demo", name: "prometheus", url: "http://localhost:9090", is_default: true }
const INSTANCES = ["prod-01:9100", "prod-02:9100", "prod-03:9100", "db-primary:9100", "edge-lb:9100"]

export function mockOverviewVariables(): OverviewVariablesResponse {
  return {
    data_source: DEMO_DS,
    servers: [
      ...INSTANCES.map((instance) => ({
        job: "node",
        instance,
        name: instance.split(":")[0],
        state: "up" as const,
      })),
      { job: "node", instance: "192.168.1.20:9100", name: "homelab", state: "down" as const },
    ],
    job: "node",
    instance: INSTANCES[0],
    error: null,
  }
}

export function mockOverview(params: {
  job?: string | null
  instance?: string | null
  range: TimeRange
}): OverviewResponse {
  const end = Math.floor(Date.now() / 1000)
  const shift = (samples: Sample[]) => samples.map((s) => ({ t: s.t - RANGE_END + end, value: s.value }))
  const instance = params.instance || INSTANCES[0]
  const shiftedRx = shift(rx)

  return {
    data_source: DEMO_DS,
    job: params.job || "node",
    instance,
    nodename: instance.split(":")[0],
    instance_found: true,
    range: params.range,
    step: stepForRange(RANGE_END - RANGE_START),
    start: end - (RANGE_END - RANGE_START),
    end,
    stats: {
      cpu: { percent: 42.8, delta: 4.2, cores: 8, load1: 1.42, spark: shift(cpuSpark) },
      memory: { percent: 68.1, delta: 0.8, used_bytes: 10.9 * GiB, total_bytes: 16 * GiB, spark: shift(memorySpark) },
      disk: {
        mount: "/",
        percent: 54.3,
        used_bytes: 271 * GiB,
        size_bytes: 500 * GiB,
        growth_bytes_per_day: 6.1 * GiB,
        mounts: [
          { mount: "/", used_pct: 55, used_bytes: 271 * GiB, size_bytes: 500 * GiB },
          { mount: "/var", used_pct: 84, used_bytes: 168 * GiB, size_bytes: 200 * GiB },
          { mount: "/home", used_pct: 31, used_bytes: 62 * GiB, size_bytes: 200 * GiB },
        ],
      },
      network: { bps: 128 * Mbit, rx_bps: 96 * Mbit, tx_bps: 32 * Mbit, device: "eth0", spark: shift(networkSpark) },
    },
    cpu_by_mode: {
      query: `avg by (mode) (rate(node_cpu_seconds_total{instance="${instance}"}[2m])) * 100`,
      series: Object.entries(cpuByMode).map(([mode, samples]) => ({ mode, samples: shift(samples) })),
    },
    memory: {
      query: `{__name__=~"node_memory_(MemTotal|MemFree|Buffers|Cached|SReclaimable)_bytes",instance="${instance}"}`,
      total_bytes: 16 * GiB,
      used_bytes: 10.9 * GiB,
      cached_bytes: 3.2 * GiB,
      buffers_bytes: 0.5 * GiB,
      free_bytes: 1.4 * GiB,
      swap_used_bytes: 0.2 * GiB,
      swap_total_bytes: 4 * GiB,
      usage: shift(memoryUsage),
    },
    network: {
      device: "eth0",
      rx: shiftedRx,
      tx: shift(tx),
      rx_current: 96.4 * Mbit,
      tx_current: 31.8 * Mbit,
      peak_rx: shiftedRx.reduce((p, s) => (s.value > p.value ? s : p), shiftedRx[0]),
      query: `rate(node_network_receive_bytes_total{instance="${instance}",device="eth0"}[2m]) * 8`,
    },
    targets: { items: targets, up: 11, down: 1, total: 12, prometheus_version: "2.54", scrape_interval: "15s" },
  }
}

