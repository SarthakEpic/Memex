import { describe, expect, it } from "vitest"
import {
  bm25Score,
  chunkMarkdown,
  resolveTermFreq,
  termFreq,
  tokenize,
  type IndexedChunk,
} from "./notes"

describe("notes retrieval primitives", () => {
  it("tokenizes text into stable lowercase terms", () => {
    expect(tokenize("Postgres, Redis & RAG!")).toEqual(["postgres", "redis", "rag"])
  })

  it("keeps terms from non-Latin scripts and accented words", () => {
    expect(tokenize("परियोजना अपडेट 2026")).toEqual(["परियोजना", "अपडेट", "2026"])
    expect(tokenize("Проект готов!")).toEqual(["проект", "готов"])
    expect(tokenize("Café résumé")).toEqual(["café", "résumé"])
  })

  it("rebuilds an empty stored term map from the chunk text", () => {
    expect(resolveTermFreq({}, "बैठक नोट्स")).toEqual({ बैठक: 1, नोट्स: 1 })

    const stored = { postgres: 2 }
    expect(resolveTermFreq(stored, "Postgres migration")).toBe(stored)
  })

  it("ranks a chunk written in a non-Latin script", () => {
    const hindi = "बैठक नोट्स में टीम ने रिलीज़ की तारीख तय की"
    const corpus: IndexedChunk[] = [
      {
        id: "hi",
        noteId: "note-hi",
        sourcePath: "/notes/hi.md",
        headingPath: "बैठक",
        chunkIndex: 0,
        text: hindi,
        termFreq: termFreq(hindi),
        tokens: 10,
      },
      {
        id: "en",
        noteId: "note-en",
        sourcePath: "/notes/en.md",
        headingPath: "Release",
        chunkIndex: 0,
        text: "Release notes for the frontend polish",
        termFreq: termFreq("Release notes for the frontend polish"),
        tokens: 7,
      },
    ]

    const results = bm25Score("रिलीज़ तारीख", corpus, 2)

    expect(results.map((result) => result.id)).toEqual(["hi"])
  })

  it("chunks markdown with heading paths", () => {
    const chunks = chunkMarkdown("# Architecture\n\n## Retrieval\n\nBM25 keeps local search simple.")

    expect(chunks).toHaveLength(1)
    expect(chunks[0]).toMatchObject({
      headingPath: "Architecture > Retrieval",
      chunkIndex: 0,
    })
  })

  it("ranks matching chunks above unrelated chunks", () => {
    const corpus: IndexedChunk[] = [
      {
        id: "a",
        noteId: "note-a",
        sourcePath: "/notes/a.md",
        headingPath: "A",
        chunkIndex: 0,
        text: "Postgres migration decisions and database pooling tradeoffs",
        termFreq: termFreq("Postgres migration decisions and database pooling tradeoffs"),
        tokens: 12,
      },
      {
        id: "b",
        noteId: "note-b",
        sourcePath: "/notes/b.md",
        headingPath: "B",
        chunkIndex: 0,
        text: "Frontend animation polish and layout ideas",
        termFreq: termFreq("Frontend animation polish and layout ideas"),
        tokens: 9,
      },
    ]

    const results = bm25Score("postgres database migration", corpus, 2)

    expect(results[0].id).toBe("a")
    expect(results[0].score).toBeGreaterThan(0)
  })
})
