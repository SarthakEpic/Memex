import { beforeEach, describe, expect, it, vi } from "vitest"

// Only the provider call is stubbed; the reply parsing runs for real.
const chatComplete = vi.hoisted(() => vi.fn())

vi.mock("@/lib/ai-client", () => ({ chatComplete }))

import { analyzeInboxEmailContentBatch, triageInboxEmailMetadataBatch } from "./ai-batch"

const metadataInput = [
  {
    id: "email-1",
    fromAddress: "sam@example.com",
    fromName: "Sam",
    subject: "Contract review",
    receivedAt: "2026-12-14T09:00:00.000Z",
    isRead: false,
    isStarred: false,
  },
]

describe("inbox AI batch replies", () => {
  beforeEach(() => {
    chatComplete.mockReset()
  })

  it("keeps the triage batch when the reply wraps it in prose", async () => {
    chatComplete.mockResolvedValue({
      ok: true,
      content: [
        "Triage for [batch 1 of 1]:",
        "```json",
        '[{"id":"email-1","category":"urgent","action":"reply_needed","needsBody":true}]',
        "```",
      ].join("\n"),
    })

    const result = await triageInboxEmailMetadataBatch(metadataInput, "user-1")

    expect(result.ok).toBe(true)
    expect(result.items).toEqual([
      { id: "email-1", category: "urgent", action: "reply_needed", needsBody: true },
    ])
  })

  it("keeps a content summary that contains brackets", async () => {
    chatComplete.mockResolvedValue({
      ok: true,
      content: [
        "Analysis [2 emails]:",
        '[{"id":"email-1","category":"important","action":"review","summary":"Sam asks for the [signed] contract","keyPoints":["Send the contract"]}]',
        "End of results.",
      ].join("\n"),
    })

    const result = await analyzeInboxEmailContentBatch(
      [{ ...metadataInput[0], body: "Please send the signed contract." }],
      "user-1"
    )

    expect(result.ok).toBe(true)
    expect(result.items[0]?.summary).toBe("Sam asks for the [signed] contract")
  })

  it("reports an invalid reply instead of accepting an empty batch", async () => {
    chatComplete.mockResolvedValue({ ok: true, content: "I could not triage these messages." })

    const result = await triageInboxEmailMetadataBatch(metadataInput, "user-1")

    expect(result.ok).toBe(false)
    expect(result.items).toEqual([])
  })
})
