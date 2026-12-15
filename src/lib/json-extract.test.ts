import { describe, expect, it } from "vitest"
import { extractJsonArray, extractJsonObject } from "./json-extract"

describe("extractJsonArray", () => {
  it("reads a fenced array even when the preamble contains brackets", () => {
    const reply = [
      "Here are the triage results [batch 1 of 2]:",
      "```json",
      '[{"id":"a1","category":"urgent"},{"id":"a2","category":"newsletter"}]',
      "```",
    ].join("\n")

    expect(extractJsonArray(reply)).toEqual([
      { id: "a1", category: "urgent" },
      { id: "a2", category: "newsletter" },
    ])
  })

  it("stops at the end of the array instead of the last bracket in the reply", () => {
    const reply = 'Scores: [0.9, 0.2, 0.4]\nNote: [index 0] is the top match]'

    expect(extractJsonArray<number>(reply)).toEqual([0.9, 0.2, 0.4])
  })

  it("keeps brackets and braces inside string values", () => {
    const reply = '[{"id":"a1","summary":"Use the [draft] path and {name} token"}]'

    expect(extractJsonArray<{ summary: string }>(reply)?.[0].summary).toBe(
      "Use the [draft] path and {name} token"
    )
  })

  it("skips an invalid candidate and uses the next complete array", () => {
    const reply = "Attempt [not json] then [1, 2, 3]"

    expect(extractJsonArray<number>(reply)).toEqual([1, 2, 3])
  })

  it("returns null when the reply holds no array", () => {
    expect(extractJsonArray("No results for this mailbox.")).toBeNull()
    expect(extractJsonArray("[1, 2")).toBeNull()
  })
})

describe("extractJsonObject", () => {
  it("reads an object followed by prose that contains braces", () => {
    const reply = [
      "Here is the draft:",
      '{"recipient":"sam@example.com","subject":"Tuesday","bodyMarkdown":"Hi Sam"}',
      "Swap the {name} placeholder before sending.",
    ].join("\n")

    expect(extractJsonObject<{ subject: string }>(reply)?.subject).toBe("Tuesday")
  })

  it("reads a nested object without cutting it short", () => {
    const reply = '```json\n{"decisions":[{"title":"Use Postgres","rationale":"Managed backups"}]}\n```'

    expect(extractJsonObject<{ decisions: { title: string }[] }>(reply)?.decisions).toEqual([
      { title: "Use Postgres", rationale: "Managed backups" },
    ])
  })

  it("ignores braces inside strings and escaped quotes", () => {
    const reply = '{"bodyMarkdown":"He said \\"use {draft}\\" here"}'

    expect(extractJsonObject<{ bodyMarkdown: string }>(reply)?.bodyMarkdown).toBe(
      'He said "use {draft}" here'
    )
  })

  it("does not return an array when an object was requested", () => {
    expect(extractJsonObject("[1, 2, 3]")).toBeNull()
  })

  it("returns null for unparseable replies", () => {
    expect(extractJsonObject("The model returned no JSON.")).toBeNull()
    expect(extractJsonObject('{"a": 1')).toBeNull()
  })
})
