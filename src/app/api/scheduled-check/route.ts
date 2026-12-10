import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { processScheduledEmails } from "@/lib/email"
import { isAuthFailure, requireUser } from "@/server/auth/guard"
import { endOfDay } from "@/server/follow-ups/follow-ups"

// POST /api/scheduled-check
// Called periodically by the open app to deliver scheduled email and surface
// time-based reminders. This acts as the "background worker" since we don't
// have a real cron daemon in the browser session.
export async function POST(req: NextRequest) {
  const auth = await requireUser(req)
  if (isAuthFailure(auth)) return auth.response

  const [delivered, dueFollowUps] = await Promise.all([
    processScheduledEmails(auth.user.id),
    db.followUp.findMany({
      where: {
        userId: auth.user.id,
        status: "open",
        dueAt: { lte: endOfDay(new Date()) },
      },
      orderBy: { dueAt: "asc" },
      take: 5,
      select: { id: true, subject: true, dueAt: true, toAddress: true },
    }),
  ])

  return NextResponse.json({
    ok: true,
    delivered,
    dueFollowUps,
    timestamp: new Date().toISOString(),
  })
}
