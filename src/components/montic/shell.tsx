"use client"

import * as React from "react"

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { CommandPalette } from "@/components/search/command-palette"

const STORAGE_KEY = "montic:sidebar"

export const SIDEBAR_INIT_SCRIPT = `try{if(localStorage.getItem("${STORAGE_KEY}")==="collapsed")document.documentElement.setAttribute("data-sidebar","collapsed")}catch(e){}`

export function toggleSidebar() {
  const root = document.documentElement
  const collapsed = root.getAttribute("data-sidebar") === "collapsed"
  if (collapsed) root.removeAttribute("data-sidebar")
  else root.setAttribute("data-sidebar", "collapsed")
  try {
    localStorage.setItem(STORAGE_KEY, collapsed ? "expanded" : "collapsed")
  } catch {}
}

type ShellCtx = { openPalette: () => void; openShortcuts: () => void }
const ShellContext = React.createContext<ShellCtx>({ openPalette: () => {}, openShortcuts: () => {} })
export const useShell = () => React.useContext(ShellContext)

function isEditable(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)
}

export const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ["Ctrl/Cmd", "K"], label: "Open search" },
  { keys: ["Ctrl/Cmd", "B"], label: "Toggle sidebar" },
  { keys: ["/"], label: "Focus page search (server picker on Overview)" },
  { keys: ["[", "]"], label: "Previous / next server on Overview" },
  { keys: ["Esc"], label: "Close dialogs and menus" },
]

export function ShellProvider({ children }: { children: React.ReactNode }) {
  const [paletteOpen, setPaletteOpen] = React.useState(false)
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false)

  const openPalette = React.useCallback(() => setPaletteOpen(true), [])
  const openShortcuts = React.useCallback(() => setShortcutsOpen(true), [])

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey
      const key = e.key.toLowerCase()
      if (mod && key === "k") {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      } else if (mod && key === "b" && !e.shiftKey && !e.altKey) {
        e.preventDefault()
        toggleSidebar()
      } else if (e.key === "/" && !mod && !e.altKey && !e.defaultPrevented && !isEditable(e.target)) {
        if (document.querySelector('[role="dialog"]')) return
        e.preventDefault()
        const input = Array.from(document.querySelectorAll<HTMLInputElement>("[data-page-search] input")).find(
          (i) => i.offsetParent !== null,
        )
        if (input) input.focus()
        else setPaletteOpen(true)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const ctx = React.useMemo(() => ({ openPalette, openShortcuts }), [openPalette, openShortcuts])

  return (
    <ShellContext.Provider value={ctx}>
      {children}
      <React.Suspense fallback={null}>
        <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      </React.Suspense>
      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription className="sr-only">Available keyboard shortcuts</DialogDescription>
          <ul className="flex flex-col gap-2.5">
            {SHORTCUTS.map((s) => (
              <li key={s.label} className="flex items-center justify-between gap-4 text-[13px] text-ink-2">
                <span>{s.label}</span>
                <span className="flex shrink-0 items-center gap-1">
                  {s.keys.map((k) => (
                    <kbd
                      key={k}
                      className="grid h-5 min-w-5 place-items-center rounded border border-[#2a2a2a] bg-[#1e1e1e] px-1.5 font-mono text-[11px] text-[#9a9a9a]"
                    >
                      {k}
                    </kbd>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </ShellContext.Provider>
  )
}
