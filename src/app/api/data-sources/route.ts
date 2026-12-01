import { connection } from "next/server"

import { getDb, isDatabaseConfigured } from "@/lib/db"
import { encryptOptional } from "@/lib/server/crypto"
import { createDataSourceSchema, databaseRequired } from "@/lib/server/data-source-admin"
import { listDataSources, type DataSourceDTO } from "@/lib/server/data-sources"
import { fail, handle, ok, readJson } from "@/lib/server/http"

export type DataSourceListItem = DataSourceDTO & { managed_targets: number }

export type DataSourcesResponse = {
  data_sources: DataSourceListItem[]
  database_configured: boolean
}

export const GET = handle(async () => {
  await connection()
  const list = await listDataSources()
  const counts = new Map<string, number>()
  if (isDatabaseConfigured()) {
    const grouped = await getDb().target.groupBy({ by: ["data_source_id"], _count: { _all: true } })
    for (const g of grouped) counts.set(g.data_source_id, g._count._all)
  }
  return ok<DataSourcesResponse>({
    data_sources: list.map((d) => ({ ...d, managed_targets: counts.get(d.id) ?? 0 })),
    database_configured: isDatabaseConfigured(),
  })
})

export const POST = handle(async (req: Request) => {
  const blocked = databaseRequired()
  if (blocked) return blocked
  const body = await readJson(req, createDataSourceSchema)
  const db = getDb()

  if (await db.dataSource.findUnique({ where: { name: body.name } })) {
    return fail(409, "conflict", `A data source named "${body.name}" already exists`)
  }

  const count = await db.dataSource.count()
  const makeDefault = count === 0 || body.is_default === true
  const data = {
    name: body.name,
    kind: body.kind,
    url: body.url,
    auth_type: body.auth_type,
    username: body.auth_type === "basic" ? (body.username ?? null) : null,
    secret: body.auth_type === "none" ? null : encryptOptional(body.secret),
    is_default: makeDefault,
  }

  const created = makeDefault
    ? (await db.$transaction([db.dataSource.updateMany({ data: { is_default: false } }), db.dataSource.create({ data })]))[1]
    : await db.dataSource.create({ data })

  const dto = (await listDataSources()).find((d) => d.id === created.id)
  return ok({ data_source: dto }, { status: 201 })
})
