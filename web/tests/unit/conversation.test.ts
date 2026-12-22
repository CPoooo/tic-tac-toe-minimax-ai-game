import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { Conversation, EMPTY_CHAT, type Chat } from "../../src/conversation"

let chat: Chat
let talk: Conversation
const texts = () => chat.lines.map(({ text }) => text)

beforeEach(() => {
  vi.useFakeTimers()
  chat = EMPTY_CHAT
  talk = new Conversation((next) => (chat = next))
})
afterEach(() => vi.useRealTimers())

describe("a conversation", () => {
  it("types before it speaks, and leaves time to read between lines", () => {
    talk.say(["First", "Second"])
    expect(chat).toEqual({ lines: [], typing: true })
    vi.advanceTimersByTime(600)
    expect(texts()).toEqual(["First"])
    expect(chat.typing).toBe(false)
    vi.advanceTimersByTime(600)
    expect(texts()).toEqual(["First"])
    vi.advanceTimersByTime(2000)
    expect(texts()).toEqual(["First", "Second"])
    expect(talk.busy).toBe(false)
  })

  it("never loses a line it had started, but drops the rest for something newer", () => {
    talk.say(["First", "Second"])
    talk.say(["News"])
    vi.advanceTimersByTime(5000)
    expect(texts()).toEqual(["First", "News"])
  })

  it("stops when hushed", () => {
    talk.say(["First"])
    talk.hush()
    vi.advanceTimersByTime(5000)
    expect(chat).toEqual(EMPTY_CHAT)
  })

  it("picks up where it left off after a pause", () => {
    talk.say(["First", "Second"])
    vi.advanceTimersByTime(600)
    talk.setPaused(true)
    expect(vi.getTimerCount()).toBe(0)
    talk.setPaused(false)
    vi.advanceTimersByTime(5000)
    expect(texts()).toEqual(["First", "Second"])
  })
})
