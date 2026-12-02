import type { ComponentProps, ReactNode } from "react"

export function MonticMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M7.43 72.06 L30.39 47.21 L34.93 51.86 L54.66 27.94 L92.57 71.51 L74.77 63.27 L69.86 68.35 L53.54 51.34 L37.69 67.01 L30.95 60.07 Z" />
    </svg>
  )
}

export function Brand() {
  return (
    <span className="flex items-center gap-2.5">
      <MonticMark className="size-7 text-ink" />
      <span className="font-brand text-[19px] font-semibold tracking-tight text-ink">montic</span>
    </span>
  )
}

export function PrimaryLink({ children, ...props }: ComponentProps<"a">) {
  return (
    <a
      {...props}
      className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-ink px-5 text-[15px] font-medium text-[#111] transition-colors hover:bg-white"
    >
      {children}
    </a>
  )
}

export function SecondaryLink({ children, ...props }: ComponentProps<"a">) {
  return (
    <a
      {...props}
      className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-white/15 bg-white/5 px-5 text-[15px] font-medium text-ink transition-colors hover:bg-white/10"
    >
      {children}
    </a>
  )
}

export function VercelTriangle() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-3.5" fill="currentColor">
      <path d="M12 2 24 22H0z" />
    </svg>
  )
}

export function Eyebrow({ children, className = "text-ink-4" }: { children: ReactNode; className?: string }) {
  return <p className={`font-mono text-[13px] tracking-[0.08em] uppercase ${className}`}>{children}</p>
}

export function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-[10px] border border-white/[0.07] bg-code px-4 py-3.5 font-mono text-[12.5px] leading-[1.75] text-[#c9c9c9]">
      {children}
    </pre>
  )
}

export function Shot({ children, className = "", ...props }: ComponentProps<"div">) {
  return (
    <div
      {...props}
      className={`overflow-hidden rounded-[14px] border border-white/10 bg-[#0e0e0e] shadow-[0_24px_60px_-12px_rgb(0_0_0/0.6)] ${className}`}
    >
      {children}
    </div>
  )
}
