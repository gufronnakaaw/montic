import { cn } from "@/lib/utils"

const MARK_PATH =
  "M7.43 72.06 L30.39 47.21 L34.93 51.86 L54.66 27.94 L92.57 71.51 L74.77 63.27 L69.86 68.35 L53.54 51.34 L37.69 67.01 L30.95 60.07 Z"

export function MonticMark({ className, size }: { className?: string; size?: number }) {
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true" className={className} width={size} height={size}>
      <path d={MARK_PATH} />
    </svg>
  )
}

export function MonticLogo({ size = 22, className }: { size?: number; className?: string }) {
  return <MonticMark className={cn("shrink-0 text-[#ededed]", className)} size={size} />
}
