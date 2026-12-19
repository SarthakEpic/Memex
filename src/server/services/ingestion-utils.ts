export function extractTitle(markdown: string): string {
  const match = markdown.match(/^#\s+(.+)$/m)
  if (match) return match[1].trim()
  return markdown.trim().split("\n")[0]?.slice(0, 60) || "Untitled"
}

// A title slug is not unique: "Q1 Q2 plan" and "Q1-Q2 plan" share one. When a
// different note already owns the path, append the content hash so new content
// gets its own note instead of replacing the existing one. Re-ingesting the
// same content resolves to the same path.
export function uniqueNoteSourcePath(basePath: string, contentHash: string): string {
  const suffix = contentHash.replace(/[^a-z0-9]/g, "").slice(0, 10) || "note"
  const stem = basePath.endsWith(".md") ? basePath.slice(0, -3) : basePath
  return `${stem}-${suffix}.md`
}

export function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    // Letters, digits, and combining marks from any script stay in the slug.
    // Filtering down to a-z0-9 folds every non-Latin title into the same
    // "untitled" path, so a later note overwrites the earlier one.
    .replace(/[^\p{L}\p{N}\p{M}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")

  return [...slug].slice(0, 60).join("") || "untitled"
}

// Email subjects repeat often ("Re: Weekly sync", "(no subject)"), so the plain
// subject path is only used when it is free or already holds this email's
// content. Otherwise the note gets an id suffix and cannot overwrite another
// message's note, chunks, and decisions.
export function emailNoteBasePath(subject: string): string {
  return `/notes/email/${slugify(subject)}.md`
}

export function emailNoteSourcePath(
  subject: string,
  emailId: string,
  existingBaseHash: string | null,
  contentHash: string
): string {
  const base = emailNoteBasePath(subject)
  if (!existingBaseHash || existingBaseHash === contentHash) return base

  const suffix = emailId.toLowerCase().replace(/[^a-z0-9]/g, "").slice(-10) || "message"
  return `/notes/email/${slugify(subject)}-${suffix}.md`
}
