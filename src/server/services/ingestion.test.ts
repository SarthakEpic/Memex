import { describe, expect, it } from "vitest"
import {
  emailNoteBasePath,
  emailNoteSourcePath,
  extractTitle,
  slugify,
} from "./ingestion-utils"

describe("ingestion helpers", () => {
  it("extracts a markdown H1 as the note title", () => {
    expect(extractTitle("# System Design\n\nBody")).toBe("System Design")
  })

  it("falls back to the first line when no H1 exists", () => {
    expect(extractTitle("Decision: use Postgres\n\nBecause relational data matters.")).toBe(
      "Decision: use Postgres"
    )
  })

  it("creates stable URL-safe slugs", () => {
    expect(slugify("Memex: Citation-First RAG!")).toBe("memex-citation-first-rag")
  })

  it("never returns an empty slug", () => {
    expect(slugify("!!!")).toBe("untitled")
  })
})

describe("email note source paths", () => {
  it("uses the subject slug when the path is free", () => {
    expect(emailNoteSourcePath("Quarterly budget", "clx1234567890abcd", null, "hash-a")).toBe(
      "/notes/email/quarterly-budget.md"
    )
  })

  it("keeps the plain path for the email that already owns it", () => {
    expect(
      emailNoteSourcePath("Quarterly budget", "clx1234567890abcd", "hash-a", "hash-a")
    ).toBe("/notes/email/quarterly-budget.md")
  })

  it("adds an id suffix instead of overwriting another email's note", () => {
    const path = emailNoteSourcePath("Quarterly budget", "clx1234567890abcd", "hash-a", "hash-b")

    expect(path).toMatch(/^\/notes\/email\/quarterly-budget-[a-z0-9]{10}\.md$/)
    expect(path).not.toBe(emailNoteBasePath("Quarterly budget"))
  })

  it("gives different emails with the same subject different paths", () => {
    const first = emailNoteSourcePath("Re: Weekly sync", "clx1111111111aaaa", "hash-a", "hash-b")
    const second = emailNoteSourcePath("Re: Weekly sync", "clx2222222222bbbb", "hash-a", "hash-c")

    expect(first).not.toBe(second)
  })

  it("falls back to a readable slug for blank subjects", () => {
    expect(emailNoteBasePath("   ")).toBe("/notes/email/untitled.md")
    expect(emailNoteSourcePath("", "clx1234567890abcd", "hash-a", "hash-b")).toBe(
      "/notes/email/untitled-567890abcd.md"
    )
  })
})
