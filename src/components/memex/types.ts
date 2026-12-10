// Shared Memex types (mirrors API responses)

export type Section =
  | "dashboard"
  | "chat"
  | "notes"
  | "decisions"
  | "timeline"
  | "email"
  | "inbox"
  | "follow-ups"
  | "analytics"
  | "settings"

export type ChatMode = "note_qa" | "app_help" | "general" | "email"

export interface NoteSummary {
  id: string
  title: string
  sourcePath: string
  project: string
  tags: string[]
  chunkCount: number
  decisionCount: number
  pinned: boolean
  createdAt: string
  updatedAt: string
}

export interface NoteDetail extends NoteSummary {
  content: string
  contentHash: string
  chunks: {
    id: string
    chunkIndex: number
    text: string
    headingPath: string
    tokens: number
  }[]
  decisions: {
    id: string
    title: string
    rationale: string
    decisionDate: string
  }[]
}

export interface DecisionSummary {
  id: string
  title: string
  decisionDate: string
  rationale: string
  alternatives: string[]
  outcome: string
  participants: string[]
  project: string
  confidence: number
  pinned: boolean
  createdAt: string
  note: { id: string; title: string; sourcePath: string }
  chunk: {
    id: string
    chunkIndex: number
    headingPath: string
    snippet: string
  }
}

export interface Citation {
  chunkId: string
  sourcePath: string
  headingPath: string
  chunkIndex: number
  snippet: string
  score: number
}

export interface ChatMessageData {
  id: string
  sessionId: string
  role: "user" | "assistant"
  content: string
  citations: Citation[]
  emailDraft: EmailDraftPayload | null
  createdAt: string
}

// Shape of the email draft payload that travels between the chat API and the UI.
// When present on an assistant message, the chat renders an interactive
// EmailDraftCard below the message text.
export interface EmailDraftPayload {
  recipient: string
  subject: string
  bodyMarkdown: string
  rationale: string
  status: "draft" | "sending" | "saved" | "sent" | "failed" | "scheduled" | "cancelled"
  accountId?: string
  requiresApproval?: boolean
  // Optional: link to the Email row once it's been sent/saved
  emailId?: string
  // Optional: error message when status === "failed"
  errorMessage?: string
  // Optional: ISO timestamp for scheduled send
  scheduledFor?: string
  // Timeline of actions taken on this draft (Draft Generated, Subject Approved,
  // User Confirmed, Email Sent, Delivery Confirmed, etc.)
  timeline: EmailTimelineEvent[]
}

export interface EmailTimelineEvent {
  action: string
  timestamp: string
  details?: string
}

export interface ChatSessionSummary {
  id: string
  title: string
  messageCount: number
  createdAt: string
  updatedAt: string
  preview: string
}

export interface EmailData {
  id: string
  toAddress: string
  fromName: string
  subject: string
  bodyMarkdown: string
  bodyHtml: string
  status: string // draft | pending_verification | queued | scheduled | sending | saved | delivered | failed | cancelled
  sourceType: string
  sourceId: string
  errorMessage: string
  queuedAt: string
  scheduledFor: string | null
  sentAt: string | null
  deliveredAt: string | null
  deliveryMode: "smtp" | "oauth" | "local" | "unknown"
  isAiGenerated: boolean
  verified: boolean
  attempts: number
  lastAttemptAt: string | null
}

export interface EmailTemplateData {
  id: string
  name: string
  type: string
  subject: string
  bodyMarkdown: string
}

export interface StatsData {
  counts: {
    notes: number
    decisions: number
    sessions: number
    messages: number
    emails: number
    emailsDelivered: number
    inbox: number
    unreadInbox: number
    urgentInbox: number
    emailAccounts: number
    followUpsOpen: number
    followUpsDue: number
    noteAnswers: number
  }
  corpus: {
    chunkCount: number
    noteCount: number
    avgTokensPerChunk: number
    uniqueTerms: number
  }
  citationCoverage: number | null
  refusalRate: number | null
  emailsBySource: { sourceType: string; count: number }[]
  decisionsByProject: { project: string; count: number }[]
  notesByProject: { project: string; count: number }[]
}

export interface TimelineEvent {
  type: "note" | "decision"
  id: string
  timestamp: string
  title: string
  project: string
  sourcePath: string
  // note-only
  chunkCount?: number
  decisionCount?: number
  // decision-only
  rationale?: string
  decisionDate?: string
  noteId?: string
  noteTitle?: string
}

export interface ProfileData {
  id: string
  email: string
  name: string
  smtpHost: string
  smtpPort: number
  smtpUser: string
  dailyDigest: boolean
  digestHour: number
  dataEncryption: boolean
  llmPrivacyMode: boolean
  autoDeleteDays: number
}

export interface ChunkDetail {
  chunk: {
    id: string
    text: string
    headingPath: string
    chunkIndex: number
    tokens: number
    note: {
      id: string
      title: string
      sourcePath: string
      project: string
      tags: string[]
    }
    decisions: {
      id: string
      title: string
      rationale: string
      decisionDate: string
    }[]
  }
}

export interface AnalyticsData {
  mostCitedChunks: {
    chunkId: string
    sourcePath: string
    headingPath: string
    chunkIndex: number
    count: number
  }[]
  recentQuestions: {
    question: string
    timestamp: string
  }[]
  questionActivity: {
    date: string
    count: number
  }[]
  projectStats: {
    project: string
    notes: number
    decisions: number
  }[]
  summary: {
    totalQuestions: number
    totalAnswers: number
    totalCitations: number
    avgCitationsPerAnswer: number
    uniqueCitedChunks: number
  }
}

export interface InboxEmailData {
  id: string
  accountId: string
  fromAddress: string
  fromName: string
  toAddress: string
  subject: string
  body: string
  bodyHtml: string
  category: string // urgent | important | normal | newsletter | spam
  action: string // reply_needed | review | archive | unsubscribe
  summary: string
  keyPoints: string[]
  suggestedReply: string
  analyzed: boolean
  threadId: string
  inReplyTo: string
  isRead: boolean
  isStarred: boolean
  isArchived: boolean
  receivedAt: string
  createdAt: string
}

export interface FollowUpEmailLink {
  id: string
  subject: string
  fromAddress: string
  fromName: string
  receivedAt: string
}

export interface FollowUpData {
  id: string
  inboxEmailId: string
  toAddress: string
  subject: string
  note: string
  dueAt: string
  status: "open" | "done" | "dismissed"
  completedAt: string | null
  createdAt: string
  updatedAt: string
  email: FollowUpEmailLink | null
}

export interface FollowUpSummaryData {
  open: number
  due: number
  overdue: number
  today: number
  upcoming: number
}

export interface EmailAccountData {
  id: string
  emailAddress: string
  displayName: string
  imapHost: string
  imapPort: number
  smtpHost: string
  smtpPort: number
  connected: boolean
  lastSyncAt: string | null
  syncMode: "oauth" | "real" | "demo"
  provider: "google" | "microsoft" | "manual" | "demo" | string
  hasOAuthConnection: boolean
  hasImapPassword: boolean
  hasSmtpPassword: boolean
}
