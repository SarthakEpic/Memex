import { describe, expect, it } from "vitest"
import {
  emailNoteBasePath,
  emailNoteSourcePath,
  extractTitle,
  slugify,
  uniqueNoteSourcePath,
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

  it("creates stable slugs from titles", () => {
    expect(slugify("Memex: Citation-First RAG!")).toBe("memex-citation-first-rag")
  })

  it("keeps letters from non-Latin titles so notes do not share a path", () => {
    expect(slugify("बैठक का समय")).toBe("बैठक-का-समय")
    expect(slugify("नोट्स")).not.toBe(slugify("बैठक"))
    expect(slugify("Café plan")).toBe("café-plan")
  })

  it("never returns an empty slug", () => {
    expect(slugify("!!!")).toBe("untitled")
  })
})

describe("note source path collisions", () => {
  it("appends a content-derived suffix before the extension", () => {
    expect(uniqueNoteSourcePath("/notes/untitled.md", "0123456789abcdef")).toBe(
      "/notes/untitled-0123456789.md"
    )
  })

  it("gives different content different paths", () => {
    const first = uniqueNoteSourcePath("/notes/untitled.md", "aaaaaaaaaaaaaaaa")
    const second = uniqueNoteSourcePath("/notes/untitled.md", "bbbbbbbbbbbbbbbb")

    expect(first).not.toBe(second)
  })

  it("stays deterministic so re-ingesting the same content finds its note", () => {
    expect(uniqueNoteSourcePath("/notes/untitled.md", "0123456789abcdef")).toBe(
      uniqueNoteSourcePath("/notes/untitled.md", "0123456789abcdef")
    )
  })

  it("falls back to a readable suffix when the hash has no letters", () => {
    expect(uniqueNoteSourcePath("/notes/untitled.md", "!!!")).toBe("/notes/untitled-note.md")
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
