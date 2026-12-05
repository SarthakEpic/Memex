import { describe, expect, it } from "vitest"
import { isInboxReviewQuestion, rankInboxCandidates } from "./review-inbox"

describe("review inbox question and candidate ranking", () => {
  it("identifies valid inbox review questions correctly", () => {
    expect(isInboxReviewQuestion("What important emails do I have?")).toBe(true)
    expect(isInboxReviewQuestion("Summarize my inbox priority messages")).toBe(true)
    expect(isInboxReviewQuestion("Draft a reply to my boss")).toBe(false)
    expect(isInboxReviewQuestion("Check messages from boss")).toBe(true)
  })

  it("ranks inbox candidates by query relevance, category, and summary match", () => {
    const emails = [
      {
        id: "1",
        fromAddress: "news@example.com",
        fromName: "Newsletter",
        subject: "Weekly digest",
        category: "newsletter",
        summary: "Weekly updates and news",
        analyzed: true,
        analysisState: "analyzed",
        triageScore: 10,
        isRead: true,
        isStarred: false,
        receivedAt: new Date("2026-09-01T11:00:00.000Z"),
      },
      {
        id: "2",
        fromAddress: "billing@example.com",
        fromName: "Billing Dept",
        subject: "Invoice payment due",
        category: "urgent",
        summary: "Please review invoice for cloud hosting deployment contract",
        analyzed: true,
        analysisState: "analyzed",
        triageScore: 80,
        isRead: false,
        isStarred: true,
        receivedAt: new Date("2026-09-01T11:30:00.000Z"),
      },
    ]

    const ranked = rankInboxCandidates("cloud hosting deployment", emails, 2)
    expect(ranked.length).toBe(2)
    expect(ranked[0].id).toBe("2")
  })
})
