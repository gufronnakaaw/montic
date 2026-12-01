import { getDb } from "@/lib/db"
import { encryptOptional } from "@/lib/server/crypto"
import { databaseRequired, updateDataSourceSchema } from "@/lib/server/data-source-admin"
import { ENV_DATA_SOURCE_ID, listDataSources } from "@/lib/server/data-sources"
import { fail, handle, ok, readJson } from "@/lib/server/http"

type Ctx = { params: Promise<{ id: string }> }

function readOnlyEnv() {
  return fail(
    403,
    "read_only",
    "This data source comes from environment variables (PROMETHEUS_URL) and can only be changed there.",
  )
}

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const { id } = await params
  if (id === ENV_DATA_SOURCE_ID) return readOnlyEnv()
  const blocked = databaseRequired()
  if (blocked) return blocked

  const body = await readJson(req, updateDataSourceSchema)
  const db = getDb()
  const current = await db.dataSource.findUnique({ where: { id } })
  if (!current) return fail(404, "not_found", "Data source not found")

  if (body.name && body.name !== current.name && (await db.dataSource.findUnique({ where: { name: body.name } }))) {
    return fail(409, "conflict", `A data source named "${body.name}" already exists`)
  }

  const authType = body.auth_type ?? current.auth_type
  const data: Record<string, unknown> = {}
  if (body.name !== undefined) data.name = body.name
  if (body.kind !== undefined) data.kind = body.kind
  if (body.url !== undefined) data.url = body.url
  if (body.auth_type !== undefined) data.auth_type = body.auth_type
  if (authType !== "basic") data.username = null
  else if (body.username !== undefined) data.username = body.username ?? null
  if (authType === "none") data.secret = null
  else if (body.secret) data.secret = encryptOptional(body.secret)
  else if (body.auth_type && body.auth_type !== current.auth_type) data.secret = null

  if (body.is_default === true) {
    await db.$transaction([
      db.dataSource.updateMany({ where: { id: { not: id } }, data: { is_default: false } }),
      db.dataSource.update({ where: { id }, data: { ...data, is_default: true } }),
    ])
  } else {
    await db.dataSource.update({ where: { id }, data })
  }

  const dto = (await listDataSources()).find((d) => d.id === id)
  return ok({ data_source: dto })
})

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const { id } = await params
  if (id === ENV_DATA_SOURCE_ID) return readOnlyEnv()
  const blocked = databaseRequired()
  if (blocked) return blocked

  const db = getDb()
  const current = await db.dataSource.findUnique({ where: { id } })
  if (!current) return fail(404, "not_found", "Data source not found")

  await db.dataSource.delete({ where: { id } })
  let promoted: string | null = null
  if (current.is_default) {
    const next = await db.dataSource.findFirst({
      orderBy: [{ kind: "asc" }, { created_at: "asc" }],
    })
    if (next) {
      await db.dataSource.update({ where: { id: next.id }, data: { is_default: true } })
      promoted = next.name
    }
  }
  return ok({ deleted: true, id, promoted_default: promoted })
})
