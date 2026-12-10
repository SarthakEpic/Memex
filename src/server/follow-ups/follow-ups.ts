// Follow-up reminders: the small, testable rules behind the /api/follow-ups
// routes. A follow-up is a promise to reply or nudge someone by a given day.

const DAY_MS = 24 * 60 * 60 * 1000

export const FOLLOW_UP_STATUSES = ["open", "done", "dismissed"] as const
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number]

export const DEFAULT_FOLLOW_UP_DAYS = 3
export const MAX_FOLLOW_UP_DAYS_AHEAD = 730
export const MAX_FOLLOW_UP_DAYS_PAST = 365
export const REMINDER_HOUR = 9

export type FollowUpBucket = "overdue" | "today" | "upcoming"

export interface FollowUpLike {
  status: string
  dueAt: Date | string
}

export interface FollowUpSummary {
  open: number
  due: number
  overdue: number
  today: number
  upcoming: number
}

export function startOfDay(date: Date): Date {
  const start = new Date(date)
  start.setHours(0, 0, 0, 0)
  return start
}

export function endOfDay(date: Date): Date {
  const end = new Date(date)
  end.setHours(23, 59, 59, 999)
  return end
}

// Reminders land at a readable hour instead of the exact minute they were made.
export function addDaysAtReminderHour(now: Date, days: number): Date {
  const target = startOfDay(now)
  target.setDate(target.getDate() + days)
  target.setHours(REMINDER_HOUR, 0, 0, 0)
  return target
}

export function defaultFollowUpDueAt(now: Date = new Date(), days = DEFAULT_FOLLOW_UP_DAYS): Date {
  return addDaysAtReminderHour(now, days)
}

// Snoozing pushes a reminder later from whichever is further ahead: today, or
// the day it is already scheduled for. Snoozing an upcoming reminder must never
// pull it closer.
export function snoozeFollowUpDueAt(currentDueAt: Date | string, now: Date, days: number): Date {
  const due = new Date(currentDueAt)
  const base = Number.isNaN(due.getTime()) || due.getTime() < now.getTime() ? now : due
  return addDaysAtReminderHour(base, days)
}

export type DueAtResult =
  | { ok: true; value: Date }
  | { ok: false; error: string }

// Accepts a calendar date (YYYY-MM-DD, treated as a local reminder day) or a
// full ISO timestamp. Rejects values too far from today so a typo cannot
// create a reminder nobody will ever see.
export function parseFollowUpDueAt(input: string | Date, now: Date = new Date()): DueAtResult {
  let value: Date

  if (input instanceof Date) {
    value = new Date(input.getTime())
  } else {
    const trimmed = input.trim()
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
    if (dateOnly) {
      value = new Date(
        Number(dateOnly[1]),
        Number(dateOnly[2]) - 1,
        Number(dateOnly[3]),
        REMINDER_HOUR,
        0,
        0,
        0
      )
    } else {
      value = new Date(trimmed)
    }
  }

  if (Number.isNaN(value.getTime())) {
    return { ok: false, error: "Due date is not a valid date" }
  }

  const earliest = now.getTime() - MAX_FOLLOW_UP_DAYS_PAST * DAY_MS
  const latest = now.getTime() + MAX_FOLLOW_UP_DAYS_AHEAD * DAY_MS
  if (value.getTime() < earliest) {
    return { ok: false, error: "Due date cannot be more than a year in the past" }
  }
  if (value.getTime() > latest) {
    return { ok: false, error: "Due date cannot be more than two years ahead" }
  }

  return { ok: true, value }
}

export function followUpBucket(dueAt: Date | string, now: Date = new Date()): FollowUpBucket {
  const due = startOfDay(new Date(dueAt)).getTime()
  const today = startOfDay(now).getTime()
  if (due < today) return "overdue"
  if (due === today) return "today"
  return "upcoming"
}

// A reminder counts as due once its day has arrived, even if the reminder hour
// has already passed. This is what the dashboard and sidebar badge surface.
export function isFollowUpDue(dueAt: Date | string, now: Date = new Date()): boolean {
  return new Date(dueAt).getTime() <= endOfDay(now).getTime()
}

export function summarizeFollowUps(items: FollowUpLike[], now: Date = new Date()): FollowUpSummary {
  const summary: FollowUpSummary = { open: 0, due: 0, overdue: 0, today: 0, upcoming: 0 }

  for (const item of items) {
    if (item.status !== "open") continue
    summary.open++
    const bucket = followUpBucket(item.dueAt, now)
    summary[bucket]++
    if (bucket !== "upcoming") summary.due++
  }

  return summary
}

export function followUpSubjectFromEmail(subject: string): string {
  const trimmed = subject.trim()
  if (!trimmed) return "Follow up on this email"
  const withPrefix = /^re:/i.test(trimmed) ? trimmed : `Reply: ${trimmed}`
  return withPrefix.slice(0, 200)
}
