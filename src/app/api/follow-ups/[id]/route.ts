import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { isAuthFailure, requireUser } from "@/server/auth/guard"
import { parseFollowUpDueAt, snoozeFollowUpDueAt } from "@/server/follow-ups/follow-ups"
import { validationError } from "@/server/validation/api"
import { followUpUpdateSchema } from "@/server/validation/mutations"

// PATCH /api/follow-ups/[id] — complete, dismiss, reopen, snooze, or edit.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser(req)
  if (isAuthFailure(auth)) return auth.response

  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const parsed = followUpUpdateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(validationError(parsed.error), { status: 400 })
  }
  const input = parsed.data

  const existing = await db.followUp.findFirst({
    where: { id, userId: auth.user.id },
    select: { id: true, dueAt: true },
  })
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  const now = new Date()
  const data: {
    status?: string
    completedAt?: Date | null
    dueAt?: Date
    subject?: string
    toAddress?: string
    note?: string
  } = {}

  if (input.status !== undefined) {
    data.status = input.status
    data.completedAt = input.status === "done" ? now : null
  }
  if (input.dueAt !== undefined) {
    const parsedDueAt = parseFollowUpDueAt(input.dueAt, now)
    if (!parsedDueAt.ok) {
      return NextResponse.json({ error: parsedDueAt.error }, { status: 400 })
    }
    data.dueAt = parsedDueAt.value
  }
  if (input.snoozeDays !== undefined) {
    data.dueAt = snoozeFollowUpDueAt(existing.dueAt, now, input.snoozeDays)
    if (data.status === undefined) data.status = "open"
    data.completedAt = null
  }
  if (input.subject !== undefined) data.subject = input.subject
  if (input.toAddress !== undefined) data.toAddress = input.toAddress
  if (input.note !== undefined) data.note = input.note

  const followUp = await db.followUp.update({ where: { id }, data })
  return NextResponse.json({ followUp })
}

// DELETE /api/follow-ups/[id]
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser(req)
  if (isAuthFailure(auth)) return auth.response

  const { id } = await params
  await db.followUp.deleteMany({ where: { id, userId: auth.user.id } })
  return NextResponse.json({ ok: true })
}
