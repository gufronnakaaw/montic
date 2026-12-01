import type { LucideIcon } from "lucide-react"
import { Bell, Compass, Layers, LayoutDashboard, Server, Settings, Target } from "lucide-react"

export type NavChild = { label: string; href: string }

export type NavItem = {
  label: string
  href: string
  icon: LucideIcon
  hint?: { text: string }
  live?: "targets" | "alerts"
  section?: string
  children?: NavChild[]
}

export const NAV: NavItem[] = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  { label: "Servers", href: "/servers", icon: Server },
  { label: "Dashboards", href: "/dashboards", icon: Layers },
  { label: "Explore", href: "/explore", icon: Compass, hint: { text: "PromQL" } },
  { label: "Alerts", href: "/alerts", icon: Bell, live: "alerts" },
  { label: "Scrape targets", href: "/targets", icon: Target, live: "targets", section: "System" },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    section: "System",
    children: [
      { label: "Data sources", href: "/settings/data-sources" },
      { label: "API tokens", href: "/settings/tokens" },
    ],
  },
]
