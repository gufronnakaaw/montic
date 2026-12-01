import { getDb } from "@/lib/db"
import { encryptOptional } from "@/lib/server/crypto"
import { databaseRequired } from "@/lib/server/data-source-admin"
import { fail, handle, ok, readJson } from "@/lib/server/http"
import { toTargetDTO, updateTargetSchema } from "@/lib/server/targets"

type Ctx = { params: Promise<{ id: string }> }

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const blocked = databaseRequired()
  if (blocked) return blocked
  const { id } = await params
  const row = await getDb().target.findUnique({ where: { id } })
  if (!row) return fail(404, "not_found", "Target not found")
  return ok({ target: toTargetDTO(row) })
})

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const blocked = databaseRequired()
  if (blocked) return blocked
  const { id } = await params
  const body = await readJson(req, updateTargetSchema)
  const db = getDb()
  const current = await db.target.findUnique({ where: { id } })
  if (!current) return fail(404, "not_found", "Target not found")

  const job = body.job ?? current.job
  const address = body.address ?? current.address
  if (job !== current.job || address !== current.address) {
    const dup = await db.target.findFirst({
      where: { data_source_id: current.data_source_id, job, address, id: { not: id } },
    })
    if (dup) return fail(409, "duplicate_target", `${address} is already managed by montic in job "${job}"`)
  }

  const { basic_auth_password, ...rest } = body
  const data: Record<string, unknown> = { ...rest }
  if (body.module === "") data.module = null
  if (body.display_name === "") data.display_name = null
  if (body.basic_auth_username === null || body.basic_auth_username === "") {
    data.basic_auth_username = null
    data.basic_auth_password = null
  } else if (basic_auth_password) {
    data.basic_auth_password = encryptOptional(basic_auth_password)
  }

  const row = await db.target.update({ where: { id }, data })
  return ok({ target: toTargetDTO(row) })
})

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const blocked = databaseRequired()
  if (blocked) return blocked
  const { id } = await params
  await getDb().target.delete({ where: { id } })
  return ok({ deleted: true, id })
})
