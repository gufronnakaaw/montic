export const REPO = "https://github.com/gufronnakaaw/montic"
export const DOCS = `${REPO}#readme`
export const CHANGELOG = `${REPO}/blob/main/CHANGELOG.md`
export const RELEASES = `${REPO}/releases`
export const DEPLOY = `https://vercel.com/new/clone?repository-url=${encodeURIComponent(REPO)}&env=DATABASE_URL,MONTIC_SECRET_KEY`
export const VERSION = "0.3.0"

export function link(href: string) {
  return /^https?:\/\//.test(href) ? { href, target: "_blank", rel: "noopener noreferrer" } : { href }
}
