// Inbox threading: Gmail and Microsoft Graph give each message a conversation
// id, but IMAP does not, so the subject is used as the thread key. Strip reply
// and forward prefixes first, otherwise every answer starts its own thread.

const REPLY_PREFIX = /^\s*(?:(?:re|fw|fwd)\s*(?:\[\d+\])?\s*:\s*)+/i

export function threadKeyFromSubject(subject: string): string {
  const key = subject
    .normalize("NFC")
    .replace(REPLY_PREFIX, "")
    .toLowerCase()
    // Keep letters, digits and combining marks from every script. Limiting the
    // key to ASCII turned non-Latin subjects into an empty key, which grouped
    // every such message under the shared "untitled" thread.
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, "")
  // Slice by code point so a key never ends on half of a surrogate pair.
  return Array.from(key).slice(0, 40).join("")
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
