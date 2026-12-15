import { beforeEach, describe, expect, it, vi } from "vitest"

// Ingestion writes through Prisma, so the database is stubbed. The path
// resolution and overwrite decisions inside ingestNote run for real.
const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  upsert: vi.fn(),
  update: vi.fn(),
  createChunk: vi.fn(),
  deleteChunks: vi.fn(),
  deleteDecisions: vi.fn(),
}))

vi.mock("@/lib/db", () => ({
  db: {
    note: { findUnique: mocks.findUnique, upsert: mocks.upsert, update: mocks.update },
    chunk: { create: mocks.createChunk, deleteMany: mocks.deleteChunks },
    decision: { deleteMany: mocks.deleteDecisions, create: vi.fn() },
  },
}))

import { contentHash } from "@/lib/notes"
import { ingestNote } from "./ingestion"

const existingNote = {
  id: "existing-note",
  title: "古いメモ",
  contentHash: "old-hash",
  sourcePath: "/notes/untitled.md",
  chunkCount: 2,
}

describe("note ingestion path collisions", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createChunk.mockResolvedValue({ id: "chunk-1" })
    mocks.update.mockResolvedValue({})
  })

  it("gives a colliding title its own path instead of replacing the existing note", async () => {
    mocks.findUnique.mockResolvedValueOnce(existingNote).mockResolvedValueOnce(null)
    mocks.upsert.mockImplementation(async ({ create }) => ({ id: "new-note", ...create }))

    const result = await ingestNote({
      userId: "user-1",
      title: "नोट्स",
      content: "# नोट्स\n\nनई सामग्री",
      extractDecisions: false,
    })

    const path = mocks.upsert.mock.calls[0][0].where.userId_sourcePath.sourcePath
    expect(path).toMatch(/^\/notes\/untitled-[0-9a-f]{10}\.md$/)
    expect(path).not.toBe(existingNote.sourcePath)
    expect(result.sourcePath).toBe(path)
    expect(mocks.deleteChunks).not.toHaveBeenCalled()
    expect(mocks.deleteDecisions).not.toHaveBeenCalled()
  })

  it("finds its own note again when the same content is ingested twice", async () => {
    const content = "# नोट्स\n\nनई सामग्री"
    const hash = await contentHash(content)
    const created = {
      id: "new-note",
      title: "नोट्स",
      contentHash: hash,
      sourcePath: "",
      chunkCount: 1,
    }
    mocks.findUnique.mockResolvedValueOnce(existingNote).mockResolvedValueOnce(null)
    mocks.upsert.mockImplementation(async ({ create }) => {
      created.sourcePath = create.sourcePath
      return { id: "new-note", ...create }
    })

    const first = await ingestNote({
      userId: "user-1",
      title: "नोट्स",
      content,
      extractDecisions: false,
    })

    // The base path still belongs to the other note, so the lookup falls
    // through to the content-derived path and recognizes its own content.
    mocks.findUnique.mockResolvedValueOnce(existingNote).mockResolvedValueOnce(created)

    const second = await ingestNote({
      userId: "user-1",
      title: "नोट्स",
      content,
      extractDecisions: false,
    })

    expect(second.skipped).toBe(true)
    expect(second.id).toBe("new-note")
    expect(second.sourcePath).toBe(first.sourcePath)
    expect(mocks.upsert).toHaveBeenCalledTimes(1)
  })

  it("keeps overwrite behavior for callers that supply a source path", async () => {
    mocks.findUnique.mockResolvedValueOnce(existingNote)
    mocks.upsert.mockImplementation(async ({ create }) => ({ id: "existing-note", ...create }))

    await ingestNote({
      userId: "user-1",
      title: "Weekly sync",
      content: "# Weekly sync\n\nUpdated notes",
      sourcePath: "/notes/email/weekly-sync.md",
      extractDecisions: false,
    })

    expect(mocks.upsert.mock.calls[0][0].where.userId_sourcePath.sourcePath).toBe(
      "/notes/email/weekly-sync.md"
    )
    expect(mocks.deleteChunks).toHaveBeenCalledWith({
      where: { noteId: "existing-note", userId: "user-1" },
    })
  })
})
