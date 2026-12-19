import { describe, expect, it } from "vitest"
import { compactChatHistoryContent, emailSearchTerms, formatInboxEmailForChat, parseEmailDisplayIntent, rankInboxEmailMatch } from "./chat-email"

describe("chat email selection", () => {
  it("extracts a sender from a request to open an email", () => {
    expect(parseEmailDisplayIntent("open Paras Plays email")).toEqual({
      query: "Paras Plays",
      useActiveEmail: false,
    })
  })

  it("treats a bare request to open the email as the message on screen", () => {
    expect(parseEmailDisplayIntent("open the email")).toEqual({ useActiveEmail: true })
    expect(parseEmailDisplayIntent("show me the email.")).toEqual({ useActiveEmail: true })
    expect(parseEmailDisplayIntent("open the email about it")).toEqual({ useActiveEmail: true })
  })

  it("keeps the active email for natural follow-up requests", () => {
    expect(parseEmailDisplayIntent("show me here")).toEqual({ useActiveEmail: true })
    expect(parseEmailDisplayIntent("what did he write?")).toEqual({ useActiveEmail: true })
  })

  it("prefers an exact sender match over a subject-only match", () => {
    const score = rankInboxEmailMatch("paras plays", {
      fromName: "Paras Plays",
      fromAddress: "paras@example.com",
      subject: "Catch up",
    })
    expect(score).toBeGreaterThan(90)
  })

  it("drops request words so a possessive sender still matches", () => {
    const intent = parseEmailDisplayIntent("open the email from my bank")
    expect(intent).toEqual({ query: "my bank", useActiveEmail: false })
    expect(emailSearchTerms(intent!.query!)).toEqual(["bank"])

    const score = rankInboxEmailMatch(intent!.query!, {
      fromName: "First National Bank",
      fromAddress: "statements@fnb.example",
      subject: "Your monthly statement",
    })
    expect(score).toBeGreaterThan(0)
  })

  it("keeps a sender name written in another script", () => {
    expect(emailSearchTerms("परास")).toEqual(["परास"])
    expect(rankInboxEmailMatch("परास", {
      fromName: "परास शर्मा",
      fromAddress: "paras@example.com",
      subject: "सप्ताहांत योजना",
    })).toBe(100)
  })

  it("ignores words that describe the request itself", () => {
    expect(emailSearchTerms("the email about the invoice please")).toEqual(["invoice"])
    expect(emailSearchTerms("from")).toEqual([])
  })

  it("formats the selected email as readable chat content", () => {
    const answer = formatInboxEmailForChat({
      id: "email-1",
      fromName: "Paras",
      fromAddress: "paras@example.com",
      toAddress: "me@example.com",
      subject: "Weekend plan",
      body: "Are you free on Saturday?",
      receivedAt: new Date("2026-08-01T10:00:00.000Z"),
    })
    expect(answer).toContain("Weekend plan")
    expect(answer).toContain("Are you free on Saturday?")
  })

  it("keeps email headers but removes a displayed body from later AI history", () => {
    const displayed = formatInboxEmailForChat({
      id: "email-1",
      fromName: "Paras",
      fromAddress: "paras@example.com",
      toAddress: "me@example.com",
      subject: "Private plan",
      body: "Sensitive body text must stay out of the next model request.",
      receivedAt: new Date("2026-08-01T10:00:00.000Z"),
    })
    const compact = compactChatHistoryContent(displayed)
    expect(compact).toContain("Private plan")
    expect(compact).toContain("paras@example.com")
    expect(compact).not.toContain("Sensitive body text")
  })
})
