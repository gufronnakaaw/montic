import { parseAsString, parseAsStringLiteral, throttle } from "nuqs/server"

export const timeRanges = ["5m", "15m", "1h", "6h", "24h", "7d"] as const
export const refreshIntervals = ["off", "5s", "15s", "30s", "1m", "5m"] as const

export type TimeRange = (typeof timeRanges)[number]
export type RefreshInterval = (typeof refreshIntervals)[number]

export const globalDefaults = { range: "1h", refresh: "30s" } as const satisfies {
  range: TimeRange
  refresh: RefreshInterval
}

export const globalSearchParams = {
  range: parseAsStringLiteral(timeRanges).withDefault(globalDefaults.range),
}

export const dataSourceLinkParams = { ds: parseAsString.withDefault("") }

export const overviewDefaults = { job: "", instance: "" } as const

export const overviewSearchParams = {
  job: parseAsString.withDefault(overviewDefaults.job),
  instance: parseAsString.withDefault(overviewDefaults.instance),
}

export const addDialogParser = <T extends string>(value: T) =>
  parseAsStringLiteral([value] as const).withOptions({ history: "push" })

export const addDataSourceSearchParams = { add: addDialogParser("datasource") }

export const serverStatuses = ["all", "up", "down"] as const
export const serverSorts = ["cpu", "mem", "disk", "name", "uptime"] as const
export const serverViews = ["grid", "list"] as const

export type ServerStatusFilter = (typeof serverStatuses)[number]
export type ServerSort = (typeof serverSorts)[number]
export type ServerView = (typeof serverViews)[number]

export const serversDefaults = { q: "", status: "all", sort: "cpu", view: "grid" } as const satisfies {
  q: string
  status: ServerStatusFilter
  sort: ServerSort
  view: ServerView
}

const searchParser = parseAsString.withDefault("").withOptions({ limitUrlUpdates: throttle(300) })

export const serversSearchParams = {
  q: searchParser,
  status: parseAsStringLiteral(serverStatuses).withDefault(serversDefaults.status),
  sort: parseAsStringLiteral(serverSorts).withDefault(serversDefaults.sort),
  view: parseAsStringLiteral(serverViews).withDefault(serversDefaults.view),
}

export const addServerSearchParams = { add: addDialogParser("server") }

export const targetStates = ["all", "up", "slow", "down", "pending"] as const
export const targetGroups = ["job", "state", "none"] as const

export type TargetStateFilter = (typeof targetStates)[number]
export type TargetJobFilter = string
export type TargetGroup = (typeof targetGroups)[number]

export const targetsDefaults = { q: "", state: "all", job: "all", group: "job" } as const satisfies {
  q: string
  state: TargetStateFilter
  job: TargetJobFilter
  group: TargetGroup
}

export const targetsSearchParams = {
  q: searchParser,
  state: parseAsStringLiteral(targetStates).withDefault(targetsDefaults.state),
  job: parseAsString.withDefault(targetsDefaults.job),
  group: parseAsStringLiteral(targetGroups).withDefault(targetsDefaults.group),
}

export const addTargetSearchParams = { add: addDialogParser("target") }

export const tokenTabs = ["sd", "mcp"] as const
export type TokenTab = (typeof tokenTabs)[number]
export const tokensSearchParams = { type: parseAsStringLiteral(tokenTabs).withDefault("sd") }

export const exploreSearchParams = {
  q: parseAsString.withDefault(""),
  mode: parseAsStringLiteral(["range", "instant"] as const).withDefault("range"),
}

export const filterOptions ={ history: "replace", shallow: true, clearOnDefault: true } as const
