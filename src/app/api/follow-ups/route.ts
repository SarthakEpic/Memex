import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { isAuthFailure, requireUser } from "@/server/auth/guard"
import {
  defaultFollowUpDueAt,
  followUpSubjectFromEmail,
  parseFollowUpDueAt,
  summarizeFollowUps,
} from "@/server/follow-ups/follow-ups"
import { validationError } from "@/server/validation/api"
import { followUpCreateSchema } from "@/server/validation/mutations"

const LIST_STATUSES = ["open", "done", "dismissed", "all"] as const
const DEFAULT_LIMIT = 100
const MAX_LIMIT = 200

// GET /api/follow-ups?status=open|done|dismissed|all&limit=100
// Returns the caller's reminders plus a summary of everything still open.
export async function GET(req: NextRequest) {
  const auth = await requireUser(req)
  if (isAuthFailure(auth)) return auth.response

  const requestedStatus = req.nextUrl.searchParams.get("status") ?? "open"
  const status = (LIST_STATUSES as readonly string[]).includes(requestedStatus)
    ? requestedStatus
    : "open"
  const requestedLimit = Number.parseInt(req.nextUrl.searchParams.get("limit") ?? "", 10)
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(requestedLimit, 1), MAX_LIMIT)
    : DEFAULT_LIMIT

  const where: { userId: string; status?: string } = { userId: auth.user.id }
  if (status !== "all") where.status = status

  const [followUps, openFollowUps] = await Promise.all([
    db.followUp.findMany({
      where,
      orderBy: [{ dueAt: "asc" }, { createdAt: "asc" }],
      take: limit,
    }),
    db.followUp.findMany({
      where: { userId: auth.user.id, status: "open" },
      select: { status: true, dueAt: true },
    }),
  ])

  const emailIds = Array.from(
    new Set(followUps.map((followUp) => followUp.inboxEmailId).filter(Boolean))
  )
  const emails = emailIds.length
    ? await db.inboxEmail.findMany({
        where: { userId: auth.user.id, id: { in: emailIds } },
        select: {
          id: true,
          subject: true,
          fromAddress: true,
          fromName: true,
          receivedAt: true,
        },
      })
    : []
  const emailById = new Map(emails.map((email) => [email.id, email]))

  return NextResponse.json({
    followUps: followUps.map((followUp) => ({
      ...followUp,
      email: followUp.inboxEmailId ? emailById.get(followUp.inboxEmailId) ?? null : null,
    })),
    summary: summarizeFollowUps(openFollowUps),
    now: new Date().toISOString(),
  })
}

// POST /api/follow-ups — create a reminder, optionally from an inbox message.
export async function POST(req: NextRequest) {
  const auth = await requireUser(req)
  if (isAuthFailure(auth)) return auth.response

  const body = await req.json().catch(() => ({}))
  const parsed = followUpCreateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(validationError(parsed.error), { status: 400 })
  }
  const input = parsed.data

  const email = input.inboxEmailId
    ? await db.inboxEmail.findFirst({
        where: { id: input.inboxEmailId, userId: auth.user.id },
        select: { id: true, subject: true, fromAddress: true },
      })
    : null
  if (input.inboxEmailId && !email) {
    return NextResponse.json({ error: "Inbox message not found" }, { status: 404 })
  }

  const subject = input.subject || (email ? followUpSubjectFromEmail(email.subject) : "")
  if (!subject) {
    return NextResponse.json({ error: "A subject is required" }, { status: 400 })
  }

  const now = new Date()
  let dueAt = defaultFollowUpDueAt(now)
  if (input.dueAt) {
    const parsedDueAt = parseFollowUpDueAt(input.dueAt, now)
    if (!parsedDueAt.ok) {
      return NextResponse.json({ error: parsedDueAt.error }, { status: 400 })
    }
    dueAt = parsedDueAt.value
  }

  const followUp = await db.followUp.create({
    data: {
      userId: auth.user.id,
      inboxEmailId: email?.id ?? "",
      toAddress: input.toAddress || email?.fromAddress || "",
      subject,
      note: input.note,
      dueAt,
      status: "open",
    },
  })

  return NextResponse.json({ followUp }, { status: 201 })
}
