import { PrismaPg } from "@prisma/adapter-pg"

import { PrismaClient } from "@/generated/prisma/client"

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL)
}

export function getDb(): PrismaClient {
  if (globalForPrisma.prisma) return globalForPrisma.prisma

  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Add your PostgreSQL connection string to .env (see .env.example).")
  }

  globalForPrisma.prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) })
  return globalForPrisma.prisma
}
