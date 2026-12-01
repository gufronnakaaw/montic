"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronRight, ExternalLink, Keyboard, Menu, MoreHorizontal, PanelLeft, Plus, Search, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { MonticLogo } from "./logo"
import { SourceSwitcher, SourceSwitcherIcon } from "@/components/data-sources/source-switcher"
import { LogoutButton, UserFooter } from "@/components/auth/user-menu"
import { NAV, type NavItem } from "./sidebar-data"
import { toggleSidebar, useShell } from "./shell"
import { SidebarRail } from "./sidebar-rail"
import { useStatus } from "./use-status"

const REPO_URL = "https://github.com/gufronnakaaw/montic"

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`)
}

const IconButton = React.forwardRef<
  HTMLButtonElement,
  React.ComponentProps<"button"> & { label: string; touch?: boolean }
>(function IconButton({ label, touch, className, children, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      {...props}
      className={cn(
        "grid place-items-center rounded-md text-ink-3 transition-colors outline-none hover:bg-surface-3 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring",
        touch ? "size-9" : "size-7",
        className,
      )}
    >
      {children}
    </button>
  )
})

function LiveHint({ kind }: { kind: "targets" | "alerts" }) {
  const { data } = useStatus()
  if (!data || !data.data_source) return null
  if (kind === "alerts") {
    if (data.alerts_firing <= 0) return null
    return (
      <span className="grid h-4 min-w-5 place-items-center rounded-full bg-white/10 px-1.5 text-[11px] font-semibold text-ink">
        {data.alerts_firing}
      </span>
    )
  }
  const { up, total } = data.targets
  if (total === 0) return null
  return (
    <span className={cn("font-mono text-[11px]", up < total ? "text-yellow" : "text-green")}>
      {up}/{total}
    </span>
  )
}

function NavHint({ item }: { item: NavItem }) {
  if (item.live) {
    return (
      <React.Suspense fallback={null}>
        <LiveHint kind={item.live} />
      </React.Suspense>
    )
  }
  return item.hint ? <span className="font-mono text-[11px] text-ink-4">{item.hint.text}</span> : null
}

const LINGER_MS = 700

const ROW_CLS ="group flex w-full items-center gap-3 rounded-lg px-2.5 text-sm transition-colors"

function NavRow({
  item,
  active,
  touch,
  onNavigate,
}: {
  item: NavItem
  active: boolean
  touch?: boolean
  onNavigate?: () => void
}) {
  const Icon = item.icon
  return (
    <div data-rail={item.href} data-active={active || undefined} className="py-px pl-5">
      <Link
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          ROW_CLS,
          touch ? "h-10" : "h-8.5",
          active ? "bg-surface-2 text-ink" : "text-[#c9c9c9] hover:bg-surface-2/60 hover:text-ink",
        )}
      >
        <Icon className={cn("size-4", active ? "text-ink" : "text-ink-2 group-hover:text-ink")} />
        <span className="flex-1">{item.label}</span>
        <NavHint item={item} />
      </Link>
    </div>
  )
}

function NavGroup({
  item,
  pathname,
  touch,
  onNavigate,
}: {
  item: NavItem
  pathname: string
  touch?: boolean
  onNavigate?: () => void
}) {
  const inside = isActive(pathname, item.href)
  const [toggled, setToggled] = React.useState<boolean | null>(null)
  const [lastPath, setLastPath] = React.useState(pathname)
  const [linger, setLinger] = React.useState(false)
  if (lastPath !== pathname) {
    setLastPath(pathname)
    if (inside) {
      setToggled(null)
      setLinger(false)
    } else if (isActive(lastPath, item.href) && toggled === null) setLinger(true)
  }
  React.useEffect(() => {
    if (!linger) return
    const timer = setTimeout(() => setLinger(false), LINGER_MS)
    return () => clearTimeout(timer)
  }, [linger])
  const open = toggled ?? (inside || linger)
  const Icon = item.icon
  const id = React.useId()
  return (
    <>
      <div data-rail={item.href} data-active={(inside && !open) || undefined} className="py-px pl-5">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setToggled(!open)}
          className={cn(
            ROW_CLS,
            "cursor-pointer text-left",
            touch ? "h-10" : "h-8.5",
            inside ? "text-ink hover:bg-surface-2/60" : "text-[#c9c9c9] hover:bg-surface-2/60 hover:text-ink",
          )}
        >
          <Icon className={cn("size-4", inside ? "text-ink" : "text-ink-2 group-hover:text-ink")} />
          <span className="flex-1">{item.label}</span>
          <ChevronRight
            className={cn("size-3.5 text-ink-3 transition-transform duration-150", open && "rotate-90")}
          />
        </button>
      </div>
      <div
        id={id}
        role="group"
        aria-label={item.label}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div data-rail-clip className="min-h-0 overflow-hidden">
          {item.children?.map((child) => {
            const active = isActive(pathname, child.href)
            return (
              <div
                key={child.href}
                data-rail={child.href}
                data-rail-indent={18}
                data-active={active || undefined}
                className="py-px pl-10"
              >
                <Link
                  href={child.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center rounded-lg px-2.5 text-[13.5px] transition-colors",
                    touch ? "h-9.5" : "h-8",
                    active ? "bg-surface-2 text-ink" : "text-ink-2 hover:bg-surface-2/60 hover:text-ink",
                  )}
                >
                  {child.label}
                </Link>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}

function MoreMenu({ touch, onNavigate }: { touch?: boolean; onNavigate?: () => void }) {
  const { openShortcuts } = useShell()
  const pathname = usePathname()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label="More" touch={touch}>
          <MoreHorizontal className="size-4" />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuItem asChild>
          <Link href={`${pathname}?add=datasource`} onClick={onNavigate}>
            <Plus /> Add data source
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            onNavigate?.()
            setTimeout(openShortcuts, 0)
          }}
        >
          <Keyboard /> Keyboard shortcuts
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a href={REPO_URL} target="_blank" rel="noreferrer">
            <ExternalLink /> GitHub / docs
          </a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function SidebarContent({
  touch,
  onNavigate,
  headerExtra,
  className,
}: {
  touch?: boolean
  onNavigate?: () => void
  headerExtra?: React.ReactNode
  className?: string
}) {
  const pathname = usePathname()
  const { openPalette } = useShell()

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", className)}>
      <div className="flex h-16 shrink-0 items-center justify-between pr-3 pl-5">
        <Link href="/" onClick={onNavigate} className="flex items-center gap-2.5">
          <MonticLogo size={22} />
          <span className="font-brand text-base font-semibold tracking-tight text-ink">montic</span>
        </Link>
        <div className="flex items-center">
          <IconButton
            label="Search"
            touch={touch}
            onClick={() => {
              onNavigate?.()
              openPalette()
            }}
          >
            <Search className="size-4" />
          </IconButton>
          <MoreMenu touch={touch} onNavigate={onNavigate} />
          {headerExtra}
        </div>
      </div>

      <div className="shrink-0 px-3 pb-3">
        <React.Suspense fallback={null}>
          <SourceSwitcher touch={touch} />
        </React.Suspense>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-2 pb-4">
        <nav aria-label="Main" className="relative flex flex-col">
          {NAV.map((item, i) => {
            const heading = item.section && item.section !== NAV[i - 1]?.section ? item.section : null
            return (
              <React.Fragment key={item.href}>
                {heading ? (
                  <div className="pt-4 pb-1.5 pl-7.5 font-mono text-[10.5px] tracking-[0.06em] text-ink-4 uppercase">
                    {heading}
                  </div>
                ) : null}
                {item.children ? (
                  <NavGroup item={item} pathname={pathname} touch={touch} onNavigate={onNavigate} />
                ) : (
                  <NavRow item={item} active={isActive(pathname, item.href)} touch={touch} onNavigate={onNavigate} />
                )}
              </React.Fragment>
            )
          })}
          <SidebarRail />
        </nav>
      </div>

      <div className="flex h-16 shrink-0 items-center border-t border-line px-2.5">
        <UserFooter touch={touch} />
      </div>
    </div>
  )
}

function RailTip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

const RAIL_BTN =
  "grid size-9 place-items-center rounded-lg text-ink-2 transition-colors outline-none hover:bg-surface-2 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"

function CollapsedRail() {
  const pathname = usePathname()
  const { openPalette } = useShell()
  return (
    <div className={cn("hidden min-h-0 w-15 flex-1 shrink-0 flex-col items-center", "in-data-[sidebar=collapsed]:flex")}>
      <div className="grid h-16 shrink-0 place-items-center">
        <RailTip label="montic">
          <Link href="/" aria-label="montic" className="grid size-9 place-items-center rounded-lg hover:bg-surface-2">
            <MonticLogo size={22} />
          </Link>
        </RailTip>
      </div>
      <div className="mb-3 shrink-0">
        <React.Suspense fallback={null}>
          <SourceSwitcherIcon />
        </React.Suspense>
      </div>
      <nav aria-label="Main" className="flex flex-col items-center gap-1">
        <RailTip label="Search">
          <button type="button" aria-label="Search" onClick={openPalette} className={RAIL_BTN}>
            <Search className="size-4" />
          </button>
        </RailTip>
        {NAV.map((item, i) => {
          const active = isActive(pathname, item.href)
          const Icon = item.icon
          const divider = item.section && item.section !== NAV[i - 1]?.section
          return (
            <React.Fragment key={item.href}>
              {divider ? <span aria-hidden className="mx-auto my-1.5 h-px w-6 bg-line-2" /> : null}
              {item.children ? (
                <DropdownMenu>
                  <RailTip label={item.label}>
                    <DropdownMenuTrigger
                      aria-label={item.label}
                      className={cn(RAIL_BTN, "cursor-pointer data-[state=open]:bg-surface-2", active && "bg-surface-3 text-ink")}
                    >
                      <Icon className="size-4" />
                    </DropdownMenuTrigger>
                  </RailTip>
                  <DropdownMenuContent side="right" align="start" sideOffset={8} className="w-48">
                    <DropdownMenuLabel className="font-mono text-[10.5px] font-normal tracking-[0.04em] text-ink-4 uppercase">
                      {item.label}
                    </DropdownMenuLabel>
                    {item.children.map((child) => (
                      <DropdownMenuItem key={child.href} asChild>
                        <Link
                          href={child.href}
                          aria-current={isActive(pathname, child.href) ? "page" : undefined}
                          className={cn(isActive(pathname, child.href) && "bg-surface-3 text-ink")}
                        >
                          {child.label}
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <RailTip label={item.label}>
                  <Link
                    href={item.href}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    className={cn(RAIL_BTN, active && "bg-surface-3 text-ink")}
                  >
                    <Icon className="size-4" />
                  </Link>
                </RailTip>
              )}
            </React.Fragment>
          )
        })}
      </nav>
      <div className="mt-auto flex h-16 shrink-0 items-center">
        <LogoutButton side="right" className="size-9 rounded-lg" />
      </div>
    </div>
  )
}

export function Sidebar() {
  return (
    <aside
      className={cn(
        "hidden h-dvh w-62 shrink-0 flex-col overflow-hidden border-r border-line bg-sidebar transition-[width] duration-200 ease-out motion-reduce:transition-none lg:flex",
        "in-data-[sidebar=collapsed]:w-15",
      )}
    >
      <SidebarContent className={cn("w-62 shrink-0", "in-data-[sidebar=collapsed]:hidden")} />
      <CollapsedRail />
    </aside>
  )
}

export function SidebarToggle({ className }: { className?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label="Toggle sidebar"
          onClick={toggleSidebar}
          className={cn(
            "hidden size-7 shrink-0 place-items-center rounded-md text-ink-3 transition-colors hover:bg-surface-3 hover:text-ink lg:grid [&_svg]:size-4",
            className,
          )}
        >
          <PanelLeft />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom">Toggle sidebar (Ctrl/Cmd+B)</TooltipContent>
    </Tooltip>
  )
}

export function MobileSidebar({ className }: { className?: string }) {
  const [open, setOpen] = React.useState(false)
  const close = React.useCallback(() => setOpen(false), [])

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label="Open navigation"
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-md text-ink-2 transition-colors outline-none hover:bg-surface-3 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring lg:hidden [&_svg]:size-4.5",
          className,
        )}
      >
        <Menu />
      </SheetTrigger>
      <SheetContent
        side="left"
        showCloseButton={false}
        aria-describedby={undefined}
        overlayClassName="lg:hidden"
        className="gap-0 border-line bg-sidebar p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-ink shadow-[8px_0_32px_rgba(0,0,0,0.5)] data-[side=left]:w-[280px] data-[side=left]:max-w-[85vw] data-[side=left]:sm:max-w-[85vw] lg:hidden"
      >
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <SidebarContent
          touch
          onNavigate={close}
          headerExtra={
            <SheetClose
              aria-label="Close navigation"
              className="grid size-9 place-items-center rounded-md text-ink-3 transition-colors outline-none hover:bg-surface-3 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-4" />
            </SheetClose>
          }
        />
      </SheetContent>
    </Sheet>
  )
}
