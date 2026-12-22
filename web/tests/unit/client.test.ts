import { afterEach, describe, expect, it, vi } from "vitest"
import { Cancelled, Engine } from "../../src/engine/client"
import { answer, WORKER_EFFORT, type HintRequest, type Request } from "../../src/engine/think"
import { BOARDS } from "../../src/settings"

const question: HintRequest = { kind: "hint", rules: BOARDS["3x3"], moves: [0, 3, 1, 4], seed: 1 }

/** Stands in for a real worker: replies on the next tick, or fails to load. */
class FakeWorker {
  static made: FakeWorker[] = []
  onmessage: ((event: { data: unknown }) => void) | null = null
  onerror: ((event: { preventDefault(): void }) => void) | null = null
  terminated = false
  constructor(private readonly broken = false) {
    FakeWorker.made.push(this)
  }
  postMessage(request: Request): void {
    setTimeout(() => {
      if (this.terminated) return
      if (this.broken) this.onerror?.({ preventDefault: vi.fn() })
      else this.onmessage?.({ data: { kind: "answer", answer: answer(request, WORKER_EFFORT) } })
    })
  }
  terminate(): void {
    this.terminated = true
  }
}
const make = (broken = false) => () => new FakeWorker(broken) as unknown as Worker

afterEach(() => {
  FakeWorker.made = []
})

describe("Engine", () => {
  it("answers through one worker, again and again", async () => {
    const engine = new Engine(make())
    expect((await engine.ask(question)).cell).toBe(2)
    await engine.ask(question)
    expect(FakeWorker.made).toHaveLength(1)
  })

  it("ends the worker when cancelled, and starts another for the next question", async () => {
    const engine = new Engine(make())
    const cancelled = expect(engine.ask(question)).rejects.toBeInstanceOf(Cancelled)
    engine.cancel()
    await cancelled
    expect(FakeWorker.made[0].terminated).toBe(true)
    expect((await engine.ask(question)).cell).toBe(2)
  })

  it("lets a new question replace the old one", async () => {
    const engine = new Engine(make())
    const first = expect(engine.ask(question)).rejects.toBeInstanceOf(Cancelled)
    expect((await engine.ask(question)).cell).toBe(2)
    await first
  })

  it("still answers when the worker can't load, or can't be made at all", async () => {
    expect((await new Engine(make(true)).ask(question)).cell).toBe(2)
    const forbidden = () => {
      throw new Error("Blocked by the page's security policy")
    }
    expect((await new Engine(forbidden).ask(question)).cell).toBe(2)
  })
})
