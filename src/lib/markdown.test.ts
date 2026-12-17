import { describe, expect, it } from "vitest"
import { markdownToHtml } from "./markdown"

describe("markdownToHtml", () => {
  it("escapes raw HTML in message bodies", () => {
    const html = markdownToHtml('<img src=x onerror="alert(1)">')

    expect(html).toContain("&lt;img")
    expect(html).not.toContain("<img")
  })

  it("blocks unsafe link protocols without leaving a dead link", () => {
    const html = markdownToHtml("[open](javascript:alert(1))")

    expect(html).toContain("open")
    expect(html).not.toContain("<a ")
    expect(html).not.toContain("javascript:")
  })

  it("keeps safe web links isolated from the application window", () => {
    const html = markdownToHtml("[docs](https://example.com/path)")

    expect(html).toContain('href="https://example.com/path"')
    expect(html).toContain('rel="noopener noreferrer"')
  })

  it("escapes query ampersands exactly once", () => {
    const html = markdownToHtml("[search](https://example.com/find?a=1&b=2)")

    expect(html).toContain('href="https://example.com/find?a=1&amp;b=2"')
    expect(html).not.toContain("&amp;amp;")
  })

  it("keeps link labels escaped and attribute quotes contained", () => {
    const html = markdownToHtml('[A & B](https://example.com/"onmouseover="alert(1))')

    expect(html).toContain(">A &amp; B</a>")
    expect(html).not.toContain('onmouseover="alert(1)"')
  })

  it("leaves underscores and asterisks inside link destinations alone", () => {
    const html = markdownToHtml(
      "[setup](https://example.com/docs/getting_started) and [more](https://example.com/a*b*c)"
    )

    expect(html).toContain('href="https://example.com/docs/getting_started"')
    expect(html).toContain('href="https://example.com/a*b*c"')
    expect(html).not.toContain("<em>")
  })

  it("keeps emphasis working inside a link label", () => {
    const html = markdownToHtml("[**urgent** update](https://example.com/read_me)")

    expect(html).toContain(
      '<a href="https://example.com/read_me" target="_blank" rel="noopener noreferrer" class="text-primary underline underline-offset-2"><strong>urgent</strong> update</a>'
    )
  })

  it("does not apply emphasis rules to code spans", () => {
    const html = markdownToHtml("Set `SNAKE_CASE_VALUE` and `a*b*c` before sending.")

    expect(html).toContain(">SNAKE_CASE_VALUE</code>")
    expect(html).toContain(">a*b*c</code>")
    expect(html).not.toContain("<em>")
  })

  it("renders a code span inside a link label without touching the URL", () => {
    const html = markdownToHtml("[`memex.dev`](https://example.com/a_b)")

    expect(html).toContain('href="https://example.com/a_b"')
    expect(html).toContain(">memex.dev</code></a>")
    expect(html).not.toContain("<em>")
  })

  it("still applies bold and italic to plain text", () => {
    const html = markdownToHtml("**bold** and _italic_")

    expect(html).toContain("<strong>bold</strong>")
    expect(html).toContain("<em>italic</em>")
  })

  it("leaves underscores inside words and identifiers alone", () => {
    const html = markdownToHtml(
      "Attach report_final_v2.pdf, set the API_KEY value, and keep user_id stable."
    )

    expect(html).toContain("report_final_v2.pdf")
    expect(html).toContain("API_KEY")
    expect(html).toContain("user_id")
    expect(html).not.toContain("<em>")
  })

  it("leaves underscores inside non-Latin words alone", () => {
    const html = markdownToHtml("Файл: отчёт_за_квартал.pdf")

    expect(html).toContain("отчёт_за_квартал.pdf")
    expect(html).not.toContain("<em>")
  })

  it("applies underscore emphasis at word boundaries and around punctuation", () => {
    const html = markdownToHtml("Please read (_draft_) before __approval__.")

    expect(html).toContain("(<em>draft</em>)")
    expect(html).toContain("<strong>approval</strong>")
  })
})
