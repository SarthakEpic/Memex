// Inbox threading: Gmail and Microsoft Graph give each message a conversation
// id, but IMAP does not, so the subject is used as the thread key. Strip reply
// and forward prefixes first, otherwise every answer starts its own thread.

const REPLY_PREFIX = /^\s*(?:(?:re|fw|fwd)\s*(?:\[\d+\])?\s*:\s*)+/i

export function threadKeyFromSubject(subject: string): string {
  return subject
    .replace(REPLY_PREFIX, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 40)
}

export function threadKeyForEmail(email: {
  threadId?: string | null
  subject?: string | null
}): string {
  const threadId = (email.threadId ?? "").trim()
  // Provider conversation ids never contain whitespace, so a spaced value is an
  // IMAP row that stored the subject itself.
  if (threadId && !/\s/.test(threadId)) return threadId
  return (
    threadKeyFromSubject(threadId) ||
    threadKeyFromSubject(email.subject ?? "") ||
    "untitled"
  )
}
