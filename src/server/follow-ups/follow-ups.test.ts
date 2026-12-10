import { describe, expect, it } from "vitest"
import {
  defaultFollowUpDueAt,
  followUpBucket,
  followUpSubjectFromEmail,
  isFollowUpDue,
  parseFollowUpDueAt,
  snoozeFollowUpDueAt,
  summarizeFollowUps,
} from "./follow-ups"

// Fixed local evening so reminder-hour and calendar-day rules are unambiguous.
const NOW = new Date(2026, 11, 10, 20, 30, 0, 0)

describe("follow-up due dates", () => {
  it("treats a calendar date as a local reminder morning", () => {
    const parsed = parseFollowUpDueAt("2026-12-13", NOW)

    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.value.getFullYear()).toBe(2026)
    expect(parsed.value.getMonth()).toBe(11)
    expect(parsed.value.getDate()).toBe(13)
    expect(parsed.value.getHours()).toBe(9)
  })

  it("keeps an explicit timestamp", () => {
    const iso = new Date(2026, 11, 12, 15, 45).toISOString()
    const parsed = parseFollowUpDueAt(iso, NOW)

    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.value.getTime()).toBe(new Date(iso).getTime())
  })

  it("rejects invalid and implausible dates", () => {
    expect(parseFollowUpDueAt("not a date", NOW).ok).toBe(false)
    expect(parseFollowUpDueAt(new Date(2031, 0, 1), NOW).ok).toBe(false)
    expect(parseFollowUpDueAt(new Date(2020, 0, 1), NOW).ok).toBe(false)
  })

  it("defaults to three days ahead at the reminder hour", () => {
    const due = defaultFollowUpDueAt(NOW)

    expect(due.getDate()).toBe(13)
    expect(due.getHours()).toBe(9)
    expect(due.getMinutes()).toBe(0)
  })

  it("snoozes an overdue reminder from today", () => {
    const due = snoozeFollowUpDueAt(new Date(2026, 11, 1, 9, 0), NOW, 1)

    expect(due.getDate()).toBe(11)
    expect(due.getHours()).toBe(9)
  })

  it("snoozes an upcoming reminder later instead of pulling it closer", () => {
    const due = snoozeFollowUpDueAt(new Date(2026, 11, 15, 9, 0), NOW, 3)

    expect(due.getDate()).toBe(18)
    expect(due.getHours()).toBe(9)
  })
})

describe("follow-up grouping", () => {
  it("buckets by calendar day, not clock time", () => {
    expect(followUpBucket(new Date(2026, 11, 9, 23, 0), NOW)).toBe("overdue")
    expect(followUpBucket(new Date(2026, 11, 10, 9, 0), NOW)).toBe("today")
    expect(followUpBucket(new Date(2026, 11, 11, 9, 0), NOW)).toBe("upcoming")
  })

  it("counts a reminder as due for the whole of its day", () => {
    expect(isFollowUpDue(new Date(2026, 11, 10, 9, 0), NOW)).toBe(true)
    expect(isFollowUpDue(new Date(2026, 11, 10, 23, 0), NOW)).toBe(true)
    expect(isFollowUpDue(new Date(2026, 11, 11, 9, 0), NOW)).toBe(false)
  })

  it("summarizes only open reminders", () => {
    const summary = summarizeFollowUps(
      [
        { status: "open", dueAt: new Date(2026, 11, 8, 9, 0) },
        { status: "open", dueAt: new Date(2026, 11, 10, 9, 0) },
        { status: "open", dueAt: new Date(2026, 11, 14, 9, 0) },
        { status: "done", dueAt: new Date(2026, 11, 1, 9, 0) },
        { status: "dismissed", dueAt: new Date(2026, 11, 2, 9, 0) },
      ],
      NOW
    )

    expect(summary).toEqual({ open: 3, due: 2, overdue: 1, today: 1, upcoming: 1 })
  })
})

describe("follow-up subjects", () => {
  it("turns an email subject into a reply reminder", () => {
    expect(followUpSubjectFromEmail("Quarterly budget")).toBe("Reply: Quarterly budget")
    expect(followUpSubjectFromEmail("Re: Quarterly budget")).toBe("Re: Quarterly budget")
    expect(followUpSubjectFromEmail("   ")).toBe("Follow up on this email")
    expect(followUpSubjectFromEmail("x".repeat(400))).toHaveLength(200)
  })
})
