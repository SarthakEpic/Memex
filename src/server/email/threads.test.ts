import { describe, expect, it } from "vitest"
import { threadKeyForEmail, threadKeyFromSubject } from "./threads"

describe("subject thread keys", () => {
  it("keeps replies in the thread of the message they answer", () => {
    const original = threadKeyFromSubject("Project update")

    expect(threadKeyFromSubject("Re: Project update")).toBe(original)
    expect(threadKeyFromSubject("RE: Re: Project update")).toBe(original)
    expect(threadKeyFromSubject("Fwd: Re: Project update")).toBe(original)
    expect(threadKeyFromSubject("Re[2]: Project update")).toBe(original)
  })

  it("keeps unrelated subjects in separate threads", () => {
    expect(threadKeyFromSubject("Project update")).not.toBe(
      threadKeyFromSubject("Invoice for December")
    )
  })

  it("keeps non-Latin subjects in their own threads", () => {
    expect(threadKeyFromSubject("परियोजना अपडेट")).toBe("परियोजना अपडेट".replace(/\s/g, ""))
    expect(threadKeyFromSubject("Re: परियोजना अपडेट")).toBe(threadKeyFromSubject("परियोजना अपडेट"))
    expect(threadKeyFromSubject("परियोजना अपडेट")).not.toBe(threadKeyFromSubject("बैठक नोट्स"))
    expect(threadKeyFromSubject("Проект")).toBe("проект")
    expect(threadKeyFromSubject("Проект")).not.toBe(threadKeyFromSubject("Счёт"))
  })
})

describe("thread keys for stored inbox rows", () => {
  it("uses a provider conversation id unchanged", () => {
    expect(threadKeyForEmail({ threadId: "18c1F2ab", subject: "Re: Project update" })).toBe(
      "18c1F2ab"
    )
  })

  it("derives a key from the subject when no thread id exists", () => {
    expect(threadKeyForEmail({ threadId: "", subject: "Re: Project update" })).toBe(
      "projectupdate"
    )
  })

  it("gives non-Latin IMAP subjects separate keys instead of one fallback", () => {
    const hindi = threadKeyForEmail({ threadId: "", subject: "बैठक नोट्स" })

    expect(hindi).not.toBe("untitled")
    expect(hindi).not.toBe(threadKeyForEmail({ threadId: "", subject: "परियोजना अपडेट" }))
  })

  it("normalizes older IMAP rows that stored the raw subject", () => {
    expect(threadKeyForEmail({ threadId: "Re: Project update", subject: "Project update" })).toBe(
      "projectupdate"
    )
  })

  it("falls back to a shared key when the subject is empty", () => {
    expect(threadKeyForEmail({ threadId: "", subject: "" })).toBe("untitled")
    expect(threadKeyForEmail({})).toBe("untitled")
  })
})
