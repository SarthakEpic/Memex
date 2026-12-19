import { describe, expect, it } from "vitest"
import { parseInline } from "./answer-renderer"

describe("chat answer inline parsing", () => {
  it("leaves underscores inside file names and identifiers alone", () => {
    const text = "Attach report_final_v2.pdf, keep API_KEY stable, and preserve user_id."

    expect(parseInline(text)).toEqual([{ kind: "text", value: text }])
  })

  it("leaves underscores inside non-Latin words alone", () => {
    const text = "Файл: отчёт_за_квартал.pdf"

    expect(parseInline(text)).toEqual([{ kind: "text", value: text }])
  })

  it("keeps underscore emphasis at word boundaries", () => {
    expect(parseInline("Read (_draft_) before sending.")).toContainEqual({
      kind: "italic",
      value: "draft",
    })
  })

  it("still renders citations and code spans", () => {
    const nodes = parseInline("See [^abc123] and `SNAKE_CASE`.")

    expect(nodes).toContainEqual({ kind: "cite", chunkId: "abc123" })
    expect(nodes).toContainEqual({ kind: "code", value: "SNAKE_CASE" })
  })
})
