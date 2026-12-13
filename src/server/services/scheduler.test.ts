import { beforeEach, describe, expect, it, vi } from "vitest"

// The scheduler orchestrates database reads and the email service, so those
// collaborators are stubbed. The loop and its guard conditions run for real.
const mocks = vi.hoisted(() => ({
  profileFindMany: vi.fn(),
  emailFindFirst: vi.fn(),
  accountFindFirst: vi.fn(),
  sendEmail: vi.fn(),
  buildDigestBody: vi.fn(),
}))

vi.mock("@/lib/db", () => ({
  db: {
    profile: { findMany: mocks.profileFindMany },
    email: { findFirst: mocks.emailFindFirst },
    emailAccount: { findFirst: mocks.accountFindFirst },
  },
}))

vi.mock("@/lib/email", () => ({
  buildDigestBody: mocks.buildDigestBody,
  executeSend: vi.fn(),
  sendEmail: mocks.sendEmail,
}))

vi.mock("@/server/auth/tokens", () => ({ deleteExpiredAuthTokens: vi.fn() }))
vi.mock("@/server/email/analysis-pipeline", () => ({ processInboxAnalysisQueue: vi.fn() }))

import { processDailyDigestsForAllUsers } from "./scheduler"

const profile = {
  userId: "user-1",
  email: "owner@example.com",
  digestHour: 0,
  user: { email: "login@example.com" },
}

describe("daily digest delivery", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.profileFindMany.mockResolvedValue([profile])
    mocks.emailFindFirst.mockResolvedValue(null)
    mocks.accountFindFirst.mockResolvedValue({ id: "account-1" })
    mocks.buildDigestBody.mockResolvedValue({
      subject: "Memex Digest",
      bodyMarkdown: "# Digest",
      hasContent: true,
    })
    mocks.sendEmail.mockResolvedValue({ id: "mail-1", status: "queued", delivered: false })
  })

  it("delivers an enabled digest without parking it as an unapproved AI draft", async () => {
    const result = await processDailyDigestsForAllUsers()

    expect(result).toEqual({ created: 1, skipped: 0 })
    expect(mocks.sendEmail).toHaveBeenCalledTimes(1)
    const input = mocks.sendEmail.mock.calls[0][0]
    expect(input).toMatchObject({
      userId: "user-1",
      toAddress: "owner@example.com",
      sourceType: "digest",
      accountId: "account-1",
      requireVerification: false,
    })
    expect(input.isAiGenerated).not.toBe(true)
  })

  it("does not send a second digest on the same day", async () => {
    mocks.emailFindFirst.mockResolvedValue({ id: "existing-digest" })

    const result = await processDailyDigestsForAllUsers()

    expect(result).toEqual({ created: 0, skipped: 1 })
    expect(mocks.sendEmail).not.toHaveBeenCalled()
  })

  it("skips when there is no digest content", async () => {
    mocks.buildDigestBody.mockResolvedValue({
      subject: "Memex Digest",
      bodyMarkdown: "",
      hasContent: false,
    })

    const result = await processDailyDigestsForAllUsers()

    expect(result).toEqual({ created: 0, skipped: 1 })
    expect(mocks.sendEmail).not.toHaveBeenCalled()
  })

  it("skips when no connected sending account is available", async () => {
    mocks.accountFindFirst.mockResolvedValue(null)

    const result = await processDailyDigestsForAllUsers()

    expect(result).toEqual({ created: 0, skipped: 1 })
    expect(mocks.sendEmail).not.toHaveBeenCalled()
  })
})
