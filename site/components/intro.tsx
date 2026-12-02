export const INTRO_SCRIPT = `document.documentElement.classList.add("js")`

export function Intro() {
  return (
    <div className="intro" aria-hidden="true">
      <svg viewBox="0 0 100 100" className="intro-mark">
        <path
          pathLength={1}
          d="M7.43 72.06 L30.39 47.21 L34.93 51.86 L54.66 27.94 L92.57 71.51 L74.77 63.27 L69.86 68.35 L53.54 51.34 L37.69 67.01 L30.95 60.07 Z"
        />
      </svg>
    </div>
  )
}
