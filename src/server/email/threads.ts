// Inbox threading: Gmail and Microsoft Graph give each message a conversation
// id, but IMAP does not, so the subject is used as the thread key. Strip reply
// and forward prefixes first, otherwise every answer starts its own thread.

// Mail clients localize the reply and forward markers, so a German "AW:" or a
// Japanese "返信:" must be stripped too. Leaving them in the subject key made
// every localized answer look like the start of a new thread.
const REPLY_PREFIXES = [
  "re",
  "aw",
  "antw",
  "wg",
  "sv",
  "vs",
  "vb",
  "odp",
  "od",
  "vp",
  "tr",
  "fw",
  "fwd",
  "enc",
  "res",
  "rv",
  "r",
  "i",
  "pd",
  "ynt",
  "ilt",
  "σχετ",
  "πρθ",
  "ответ",
  "пересл",
  "відп",
  "رد",
  "回复",
  "回覆",
  "答复",
  "转发",
  "轉寄",
  "返信",
  "転送",
  "답장",
  "전달",
]

const REPLY_PREFIX = new RegExp(
  `^\\s*(?:(?:${REPLY_PREFIXES.join("|")})\\s*(?:\\[\\d+\\])?\\s*[:：]\\s*)+`,
  "iu"
)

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
