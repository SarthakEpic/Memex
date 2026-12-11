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
})
