import { spawnSync } from "node:child_process"

if (!process.env.DATABASE_URL) {
  console.error(
    "\nmontic needs a PostgreSQL database. Set DATABASE_URL to a PostgreSQL connection string and try again.\nSee .env.example and the README.\n",
  )
  process.exit(1)
}

const result = spawnSync("prisma", ["migrate", "deploy"], { stdio: "inherit", shell: true })
process.exit(result.status ?? 1)
