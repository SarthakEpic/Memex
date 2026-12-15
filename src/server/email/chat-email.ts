export type ChatEmailRecord = {
  id: string
  fromName: string
  fromAddress: string
  toAddress: string
  subject: string
  body: string
  receivedAt: Date
}

export type EmailDisplayIntent = {
  query?: string
  useActiveEmail: boolean
}

const DISPLAY_PREFIX = /^(?:open|show|read|display|view)\s+(?:me\s+)?(?:the\s+)?/i

export function parseEmailDisplayIntent(message: string): EmailDisplayIntent | null {
  const text = message.trim()
  const lower = text.toLowerCase()
  const usesActiveReference = /\b(?:it|this|that|here|the email|the mail)\b/.test(lower)

  if (/^(?:show|open|read|display|view)\s+(?:me\s+)?(?:it|this|that|here)\b/i.test(text)) {
    return { useActiveEmail: true }
  }

  // "Open the email" on its own points at the message already on screen, so the
  // bare phrase must stand alone; a qualifier after it ("open the email from my
  // bank") asks for a new lookup instead.
  if (/^(?:show|open|read|display|view)\s+(?:me\s+)?(?:the\s+)?(?:email|mail|message)\s*[.!?]*$/i.test(text)) {
    return { useActiveEmail: true }
  }

  if (/^(?:what did|what does)\s+(?:he|she|they|it)\s+(?:write|say)\b/i.test(text) || /^(?:read|summari[sz]e)\s+it\b/i.test(text)) {
    return { useActiveEmail: true }
  }

  if (!/\b(?:email|mail|message)\b/i.test(text) || !DISPLAY_PREFIX.test(text)) return null

  const query = text
    .replace(DISPLAY_PREFIX, "")
    .replace(/\b(?:email|mail|message)\b/gi, "")
    .replace(/\b(?:from|by)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim()

  if (query && emailSearchTerms(query).length > 0) return { query, useActiveEmail: false }
  return usesActiveReference ? { useActiveEmail: true } : null
}

export function rankInboxEmailMatch(query: string, email: Pick<ChatEmailRecord, "fromName" | "fromAddress" | "subject">): number {
  const normalizedQuery = normalize(query)
  if (!normalizedQuery) return 0

  const sender = normalize(`${email.fromName} ${email.fromAddress}`)
  const subject = normalize(email.subject)
  if (sender.includes(normalizedQuery)) return 100
  if (subject.includes(normalizedQuery)) return 80

  const terms = normalizedQuery.split(" ").filter((term) => term.length > 1)
  return terms.reduce((score, term) => score + (sender.includes(term) ? 10 : 0) + (subject.includes(term) ? 6 : 0), 0)
}

// Words that describe the request rather than the message being looked for.
// Keeping them would make a phrase like "the email from my bank" search for
// "my" as if it were part of the sender's name.
const QUERY_STOP_WORDS = new Set([
  "a", "an", "the", "my", "me", "our", "your", "please", "about", "regarding",
  "email", "emails", "mail", "mails", "message", "messages", "from", "by",
  "of", "to", "in", "on", "at", "for", "with", "that", "this", "and",
  "it", "its", "here", "there",
])

export function emailSearchTerms(query: string, limit = 12): string[] {
  const terms = normalize(query)
    .split(" ")
    .filter((term) => term.length > 1 && !QUERY_STOP_WORDS.has(term))
  return Array.from(new Set(terms)).slice(0, limit)
}

export function formatInboxEmailForChat(email: ChatEmailRecord): string {
  const sender = email.fromName || email.fromAddress
  const received = email.receivedAt.toLocaleString([], {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
  const body = email.body.trim() || "(This email has no readable text body.)"

  return [
    `## ${email.subject || "(no subject)"}`,
    `**From:** ${sender} <${email.fromAddress}>`,
    `**To:** ${email.toAddress}`,
    `**Received:** ${received}`,
    "",
    "---",
    "",
    body,
    "",
    "---",
    "Reply in this chat with what you want to say, and I will prepare a draft for your review.",
  ].join("\n")
}

function normalize(value: string) {
  // Keep letters, digits, and combining marks so non-Latin names survive intact.
  return value.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim()
}

// Keep full email bodies visible to the user, but never replay them through
// later model requests. The local chat session already retains the selected ID.
export function compactChatHistoryContent(content: string): string {
  if (!content.startsWith("## ") || !content.includes("**From:**") || !content.includes("---")) {
    return content
  }

  const lines = content.split(/\r?\n/)
  const header = lines
    .filter((line) => line.startsWith("## ") || line.startsWith("**From:**") || line.startsWith("**To:**") || line.startsWith("**Received:**"))
    .slice(0, 4)

  return header.join("\n") + "\n\n[Opened email body omitted from later AI context. Use the selected email only when drafting a reply.]"
}