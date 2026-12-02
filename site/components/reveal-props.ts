import type { CSSProperties } from "react"

const delayStyle = (delay: number) => ({ "--reveal-delay": `${delay}ms` }) as CSSProperties

export function reveal(delay = 0) {
  return { "data-reveal": "", style: delayStyle(delay) }
}

export function enter(delay = 0, variant?: "rise") {
  return { "data-enter": variant ?? "", style: delayStyle(delay) }
}
