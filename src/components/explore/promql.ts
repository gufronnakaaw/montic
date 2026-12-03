export const PROMQL_FUNCTIONS = [
  "abs",
  "absent",
  "absent_over_time",
  "avg_over_time",
  "ceil",
  "changes",
  "clamp",
  "clamp_max",
  "clamp_min",
  "count_over_time",
  "day_of_month",
  "day_of_week",
  "delta",
  "deriv",
  "exp",
  "floor",
  "histogram_quantile",
  "hour",
  "idelta",
  "increase",
  "irate",
  "label_join",
  "label_replace",
  "last_over_time",
  "ln",
  "log10",
  "log2",
  "max_over_time",
  "min_over_time",
  "minute",
  "month",
  "predict_linear",
  "quantile_over_time",
  "rate",
  "resets",
  "round",
  "scalar",
  "sort",
  "sort_desc",
  "sqrt",
  "stddev_over_time",
  "sum_over_time",
  "time",
  "timestamp",
  "vector",
  "year",
] as const

export const PROMQL_AGGREGATIONS = [
  "sum",
  "avg",
  "min",
  "max",
  "count",
  "count_values",
  "group",
  "stddev",
  "stdvar",
  "topk",
  "bottomk",
  "quantile",
] as const

export const PROMQL_KEYWORDS = ["by", "without", "on", "ignoring", "group_left", "group_right", "and", "or", "unless", "offset", "bool"] as const

const FUNCTION_SET = new Set<string>([...PROMQL_FUNCTIONS, ...PROMQL_AGGREGATIONS])
const KEYWORD_SET = new Set<string>(PROMQL_KEYWORDS)

export type TokenKind = "string" | "duration" | "number" | "function" | "keyword" | "label" | "metric" | "punct" | "space"
export type Token = { text: string; kind: TokenKind }

const TOKEN_RE =
  /("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?|`[^`]*`?)|(\[[^\]\n]*\]?)|(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?[smhdwy]?)|([a-zA-Z_:][a-zA-Z0-9_:]*)|(\s+)|([\s\S])/g

export function tokenize(src: string): Token[] {
  const out: Token[] = []
  let depth = 0
  let m: RegExpExecArray | null
  TOKEN_RE.lastIndex = 0
  while ((m = TOKEN_RE.exec(src))) {
    const [text, str, dur, num, ident, space] = m
    if (str) out.push({ text, kind: "string" })
    else if (dur) out.push({ text, kind: "duration" })
    else if (num) out.push({ text, kind: "number" })
    else if (ident) {
      const next = src.slice(TOKEN_RE.lastIndex).match(/^\s*(\S)/)?.[1]
      if (depth > 0) out.push({ text, kind: "label" })
      else if (KEYWORD_SET.has(text)) out.push({ text, kind: "keyword" })
      else if (FUNCTION_SET.has(text) && next === "(") out.push({ text, kind: "function" })
      else out.push({ text, kind: "metric" })
    } else if (space) out.push({ text, kind: "space" })
    else {
      if (text === "{") depth++
      if (text === "}") depth = Math.max(0, depth - 1)
      out.push({ text, kind: "punct" })
    }
  }
  return out
}

export function wordAt(src: string, caret: number) {
  const before = src.slice(0, caret)
  const match = before.match(/[a-zA-Z_:][a-zA-Z0-9_:]*$/)
  if (!match) return null
  const start = caret - match[0].length
  const after = src.slice(caret).match(/^[a-zA-Z0-9_:]*/)?.[0] ?? ""
  const opened = (before.match(/\{/g) ?? []).length
  const closed = (before.match(/\}/g) ?? []).length
  const quotes = (before.match(/"/g) ?? []).length
  if (opened > closed || quotes % 2 === 1) return null
  if (/\[[^\]]*$/.test(before)) return null
  return { word: match[0], start, end: caret + after.length }
}
