export function register() {
  if (process.env.DATABASE_URL) return
  throw new Error(
    "montic needs a PostgreSQL database. Set DATABASE_URL to a PostgreSQL connection string and restart. See .env.example and the README.",
  )
}
