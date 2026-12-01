import type { Sample } from "@/app/api/overview/types"
import { VB, areaPath, monotonePath, toPoints } from "./chart-utils"

export function AreaSparkline({
  id,
  samples,
  color,
  domain,
  fromOpacity = 0.22,
  toOpacity = 0,
  strokeWidth = 1.5,
  className,
}: {
  id: string
  samples: readonly Sample[]
  color: string
  domain?: readonly [number, number]
  fromOpacity?: number
  toOpacity?: number
  strokeWidth?: number
  className?: string
}) {
  if (samples.length < 2) return null
  const values = samples.map((s) => s.value)
  let dom = domain
  if (!dom) {
    const min = Math.min(...values)
    const max = Math.max(...values)
    const pad = (max - min || 1) * 0.04
    dom = [min - pad, max + pad]
  }
  const pts = toPoints(samples, [samples[0].t, samples[samples.length - 1].t], dom)
  const gid = `spark-${id}`

  return (
    <svg
      viewBox={`0 0 ${VB} ${VB}`}
      preserveAspectRatio="none"
      className={className}
      overflow="visible"
      aria-hidden
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity={fromOpacity} />
          <stop offset="1" stopColor={color} stopOpacity={toOpacity} />
        </linearGradient>
      </defs>
      <path d={areaPath(pts, VB)} fill={`url(#${gid})`} />
      <path
        d={monotonePath(pts)}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
