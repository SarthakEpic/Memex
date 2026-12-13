import { NextRequest, NextResponse } from "next/server"
import { resendEmail } from "@/lib/email"
import { isAuthFailure, requireUser } from "@/server/auth/guard"

// POST /api/emails/[id]/resend
// Retry a failed, locally saved, or cancelled email. A cancelled draft that was
// never approved is restored to review instead of being sent.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser(req)
  if (isAuthFailure(auth)) return auth.response

  const { id } = await params
  const outcome = await resendEmail(id, auth.user.id)

  if (outcome.kind === "not_found") {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }
  if (outcome.kind === "ineligible") {
    return NextResponse.json({ error: outcome.error, status: outcome.status }, { status: 409 })
  }
  if (outcome.kind === "restored") {
    return NextResponse.json({
      id: outcome.id,
      status: "pending_verification",
      delivered: false,
      requiresVerification: true,
      message: "Draft restored for review. Verify it before it is sent.",
    })
  }

  const result = outcome.result
  if (result.delivered || result.status === "saved") {
    return NextResponse.json({
      ...result,
      message: result.delivered
        ? "Email accepted by the connected SMTP server."
        : "No mail provider is connected. The email remains saved locally and was not sent.",
    })
  }
  return NextResponse.json(
    {
      ...result,
      message: `Resend failed: ${result.error || "Unknown error"}`,
    },
    { status: 500 }
  )
}
