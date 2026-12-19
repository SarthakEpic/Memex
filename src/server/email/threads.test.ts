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

  it("strips reply and forward markers from localized mail clients", () => {
    expect(threadKeyFromSubject("AW: Projekt")).toBe("projekt")
    expect(threadKeyFromSubject("WG: Projekt")).toBe("projekt")
    expect(threadKeyFromSubject("SV: Projekt")).toBe("projekt")
    expect(threadKeyFromSubject("Odp: Projekt")).toBe("projekt")
    expect(threadKeyFromSubject("TR: Projet")).toBe("projet")
    expect(threadKeyFromSubject("Ответ: Проект")).toBe("проект")
    expect(threadKeyFromSubject("ΣΧΕΤ: Έργο")).toBe("έργο")
    expect(threadKeyFromSubject("返信: 件名")).toBe("件名")
    expect(threadKeyFromSubject("回复: 项目")).toBe("项目")
    expect(threadKeyFromSubject("回复：项目")).toBe("项目")
    expect(threadKeyFromSubject("답장: 제목")).toBe("제목")
  })

  it("chains a localized marker with an English one", () => {
    expect(threadKeyFromSubject("AW: Re: Projekt")).toBe(threadKeyFromSubject("Projekt"))
    expect(threadKeyFromSubject("Fwd: 回复: 项目")).toBe(threadKeyFromSubject("项目"))
  })

  it("leaves ordinary words that start like a marker alone", () => {
    expect(threadKeyFromSubject("Response: draft")).toBe("responsedraft")
    expect(threadKeyFromSubject("Reasonable: plan")).toBe("reasonableplan")
    expect(threadKeyFromSubject("Invoice: December")).toBe("invoicedecember")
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
