import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { createEmail, resendEmail, verifyEmail } from "@/lib/email"
import { isAuthFailure, requireUser } from "@/server/auth/guard"
import { rateLimit } from "@/server/security/rate-limit"
import {
  createEmailSchema,
  patchEmailSchema,
  validationError,
} from "@/server/validation/api"

// GET /api/emails?status=X&sourceType=Y
export async function GET(req: NextRequest) {
  const auth = await requireUser(req)
  if (isAuthFailure(auth)) return auth.response

  const status = req.nextUrl.searchParams.get("status")
  const sourceType = req.nextUrl.searchParams.get("sourceType")
  const where: { userId: string; status?: string; sourceType?: string } = { userId: auth.user.id }
  if (status) where.status = status
  if (sourceType) where.sourceType = sourceType

  const emails = await db.email.findMany({
    where,
    orderBy: { queuedAt: "desc" },
    take: 200,
  })
  return NextResponse.json({
    emails: emails.map((e) => ({ ...e })),
  })
}

// POST /api/emails — create email (draft, pending verification, or send immediately)
// Body: { toAddress, subject, bodyMarkdown, sourceType?, sourceId?, fromName?, scheduledFor?, isAiGenerated?, requireVerification? }
export async function POST(req: NextRequest) {
  const auth = await requireUser(req)
  if (isAuthFailure(auth)) return auth.response

  const limited = await rateLimit(req, { name: "emails:create", limit: 60, windowMs: 60_000, userId: auth.user.id })
  if (limited) return limited

  const body = await req.json().catch(() => ({}))
  const parsed = createEmailSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(validationError(parsed.error), { status: 400 })
  }
  const {
    toAddress,
    subject,
    bodyMarkdown,
    sourceType,
    sourceId,
    fromName,
    scheduledFor,
    isAiGenerated,
    requireVerification,
    accountId,
    idempotencyKey,
  } = parsed.data

  // Resolve "me" profile if toAddress is "me" or empty
  let recipient = toAddress
  if (toAddress === "me" || !toAddress) {
    const profile = await db.profile.findUnique({ where: { userId: auth.user.id } })
    recipient = profile?.email || "you@memex.local"
  }

  if (accountId) {
    const account = await db.emailAccount.findFirst({
      where: {
        id: accountId,
        userId: auth.user.id,
        connected: true,
        OR: [{ smtpPassword: { not: "" } }, { oauthRefreshToken: { not: "" } }],
      },
      select: { id: true },
    })
    if (!account) {
      return NextResponse.json({ error: "Select a currently connected sending account." }, { status: 400 })
    }
  }
  const result = await createEmail({
    userId: auth.user.id,
    toAddress: recipient,
    subject,
    bodyMarkdown,
    sourceType: sourceType || "manual",
    sourceId: sourceId || "",
    fromName: fromName || "Memex",
    accountId,
    idempotencyKey,
    scheduledFor: scheduledFor ? new Date(scheduledFor) : null,
    isAiGenerated: isAiGenerated ?? false,
    // Chat and AI messages always create a pending confirmation record first.
    requireVerification: sourceType === "chat" || isAiGenerated === true || requireVerification === true,
  })

  return NextResponse.json(result)
}

// PATCH /api/emails — verify, resend, cancel, or update an email
// Body: { action: "verify" | "resend" | "cancel" | "edit", id, ...fields }
export async function PATCH(req: NextRequest) {
  const auth = await requireUser(req)
  if (isAuthFailure(auth)) return auth.response

  const limited = await rateLimit(req, { name: "emails:patch", limit: 80, windowMs: 60_000, userId: auth.user.id })
  if (limited) return limited

  const body = await req.json().catch(() => ({}))
  const parsed = patchEmailSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(validationError(parsed.error), { status: 400 })
  }
  const { action, id, subject, bodyMarkdown, toAddress } = parsed.data

  switch (action) {
    case "verify": {
      // Human verification completed — send the email
      const result = await verifyEmail(id, auth.user.id)
      return NextResponse.json(result)
    }
    case "resend": {
      // Retry a failed, locally saved, or cancelled email
      const outcome = await resendEmail(id, auth.user.id)
      if (outcome.kind === "not_found") {
        return NextResponse.json({ error: "Not found" }, { status: 404 })
      }
      if (outcome.kind === "ineligible") {
        return NextResponse.json({ error: outcome.error }, { status: 409 })
      }
      if (outcome.kind === "restored") {
        return NextResponse.json({ ok: true, status: "pending_verification" })
      }
      return NextResponse.json(outcome.result)
    }
    case "cancel": {
      // Cancel a pending/scheduled email
      const cancelled = await db.email.updateMany({
        where: {
          id,
          userId: auth.user.id,
          status: { in: ["pending_verification", "queued", "scheduled", "saved", "failed"] },
        },
        data: { status: "cancelled" },
      })
      if (cancelled.count !== 1) {
        return NextResponse.json({ error: "This email cannot be cancelled in its current state." }, { status: 409 })
      }
      return NextResponse.json({ ok: true, status: "cancelled" })
    }
    case "edit": {
      // Edit a draft or pending email
      const existing = await db.email.findFirst({ where: { id, userId: auth.user.id } })
      if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })
      if (!["pending_verification", "failed", "saved"].includes(existing.status)) {
        return NextResponse.json({ error: "Only pending, failed, or locally saved emails can be edited." }, { status: 409 })
      }

      const data: { subject?: string; bodyMarkdown?: string; bodyHtml?: string; toAddress?: string; verified?: boolean; confirmedAt?: null } = {}
      if (subject !== undefined) data.subject = subject
      if (bodyMarkdown !== undefined) {
        data.bodyMarkdown = bodyMarkdown
        const { markdownToHtml } = await import("@/lib/markdown")
        data.bodyHtml = await markdownToHtml(bodyMarkdown)
      }
      if (toAddress !== undefined) data.toAddress = toAddress
      if (existing.status === "pending_verification") {
        data.verified = false
        data.confirmedAt = null
      }
      await db.email.update({ where: { id }, data })
      const email = await db.email.findFirstOrThrow({ where: { id, userId: auth.user.id } })
      return NextResponse.json({ email })
    }
    default:
      return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 })
  }
}
