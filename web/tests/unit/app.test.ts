// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { App } from "../../src/ui/app"

/** The whole game without a browser: no worker, so the engine answers on the spot. */
function open(options: { seed?: number } = {}) {
  const host = document.createElement("div")
  document.body.replaceChildren(host)
  const root = host.attachShadow({ mode: "open" })
  const app = new App({
    root,
    createWorker: () => {
      throw new Error("No workers here")
    },
    storageKey: "test",
    sound: false,
    reducedMotion: true,
    seed: options.seed ?? 1,
  })
  const find = <E extends HTMLElement>(selector: string) => root.querySelector<E>(selector)!
  return {
    app,
    root,
    cells: () => [...root.querySelectorAll<HTMLButtonElement>(".cell")],
    press: (action: string) => find<HTMLButtonElement>(`[data-action="${action}"]`).click(),
    choose: (name: string, value: string) => find<HTMLInputElement>(`input[name="${name}"][value="${value}"]`).click(),
    flip: (name: string) => find<HTMLInputElement>(`input[name="${name}"]`).click(),
    text: (part: string) => find(`[data-part="${part}"]`).textContent,
    marks: () => [...root.querySelectorAll<HTMLElement>(".cell")].filter((cell) => cell.dataset.side).length,
  }
}

/** What the opponent has said so far, oldest first. */
const said = (root: ShadowRoot) => [...root.querySelectorAll("[data-line]")].map((line) => line.textContent!)

const letTheAiMove = () => vi.advanceTimersByTimeAsync(500)

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
})
afterEach(() => vi.useRealTimers())

describe("playing", () => {
  it("answers your move, and never lets you move for the AI", async () => {
    const game = open()
    game.cells()[4].click()
    expect(game.text("headline")).toBe("Thinking…")
    game.cells()[0].click()
    expect(game.marks()).toBe(1)
    await letTheAiMove()
    expect(game.marks()).toBe(2)
    expect(game.text("headline")).toBe("Your move")
  })

  it("counts a lost game, and undo takes the loss back", async () => {
    const game = open()
    game.choose("level", "hard")
    game.choose("board", "4x4")
    game.choose("starter", "ai")
    await letTheAiMove()
    // The starter wins 4x4 by force, and taking the first empty square puts up no fight.
    while (game.text("headline") === "Your move") {
      game.cells().find((cell) => !cell.dataset.side)!.click()
      await letTheAiMove()
    }
    expect(game.text("headline")).toBe("You lost")
    expect(game.text("losses")).toBe("1")
    game.press("undo")
    expect(game.text("losses")).toBe("0")
    expect(game.text("headline")).toBe("Your move")
  })

  it("undo while the AI is thinking takes your move back and stops the reply", async () => {
    const game = open()
    game.cells()[4].click()
    game.press("undo")
    await letTheAiMove()
    expect(game.marks()).toBe(0)
  })

  it("lets the AI start when asked", async () => {
    const game = open()
    game.choose("starter", "ai")
    await letTheAiMove()
    expect(game.marks()).toBe(1)
    expect(game.text("headline")).toBe("Your move")
  })

  it("changing the board starts a new game of that size", async () => {
    const game = open()
    game.cells()[4].click()
    game.choose("board", "7x7")
    await letTheAiMove()
    expect(game.cells()).toHaveLength(49)
    expect(game.marks()).toBe(0)
  })
})

describe("looking inside", () => {
  it("writes the AI's scores on the empty squares only when asked", async () => {
    const game = open()
    game.choose("level", "max")
    game.cells()[0].click()
    await letTheAiMove()
    const written = () => game.cells().filter((cell) => !cell.dataset.side && cell.textContent)
    expect(written()).toHaveLength(0)
    game.flip("scores")
    expect(written()).toHaveLength(7)
    // Answering a corner anywhere but the centre loses.
    expect(written().every((cell) => /^L\d$/.test(cell.textContent!))).toBe(true)
  })

  it("points at a square when you ask for a hint, and forgets it once you move", async () => {
    const game = open()
    game.press("hint")
    await vi.advanceTimersByTimeAsync(0)
    expect(game.root.querySelectorAll(".hinted")).toHaveLength(1)
    game.cells()[0].click()
    expect(game.root.querySelectorAll(".hinted")).toHaveLength(0)
  })

  it("compares all four ways and says they agree", async () => {
    const game = open()
    game.press("compare")
    await vi.advanceTimersByTimeAsync(0)
    expect(game.root.querySelectorAll(".compare li")).toHaveLength(4)
    expect(game.text("verdict")).toContain("the same score")
  })
})

describe("the host's controls", () => {
  it("pausing stops the AI, and unpausing lets it carry on", async () => {
    const game = open()
    game.cells()[4].click()
    game.app.setPaused(true)
    await letTheAiMove()
    expect(game.marks()).toBe(1)
    game.app.setPaused(false)
    await letTheAiMove()
    expect(game.marks()).toBe(2)
  })

  it("closing mid-thought leaves nothing running", async () => {
    const game = open()
    game.cells()[4].click()
    game.app.destroy()
    expect(vi.getTimerCount()).toBe(0)
  })

  it("remembers settings for next time", () => {
    open().choose("level", "hard")
    expect(open().root.querySelector<HTMLInputElement>('input[value="hard"]')!.checked).toBe(true)
  })
})

describe("the opponent", () => {
  const mood = (root: ShadowRoot) => root.querySelector<HTMLElement>('[data-part="portrait"]')!.dataset.mood

  it("introduces itself, and somebody else sits down when the level changes", async () => {
    const game = open()
    expect(game.text("name")).toBe("Spike")
    await vi.advanceTimersByTimeAsync(1000)
    expect(said(game.root)).toHaveLength(1)
    game.choose("level", "max")
    expect(game.text("name")).toBe("Max")
    expect(said(game.root)).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(1000)
    expect(said(game.root)[0]).toMatch(/can't lose on this board|The best you can do is a draw/)
  })

  it("nags, then falls asleep and says nothing more, then wakes when you move", async () => {
    const game = open()
    await vi.advanceTimersByTimeAsync(13_000)
    expect(mood(game.root)).toBe("drowsy")
    await vi.advanceTimersByTimeAsync(14_000)
    expect(mood(game.root)).toBe("asleep")
    const before = said(game.root).length
    await vi.advanceTimersByTimeAsync(600_000)
    expect(said(game.root)).toHaveLength(before)
    game.cells()[4].click()
    await vi.advanceTimersByTimeAsync(3000)
    expect(mood(game.root)).not.toBe("asleep")
    expect(said(game.root).length).toBeGreaterThan(before)
  })

  it("dozes off when you undo over and over", async () => {
    const game = open()
    game.choose("board", "7x7")
    for (const cell of [0, 6, 42]) {
      game.cells()[cell].click()
      await letTheAiMove()
    }
    game.press("undo")
    game.press("undo")
    expect(mood(game.root)).not.toBe("asleep")
    game.press("undo")
    expect(mood(game.root)).toBe("asleep")
  })

  it("takes over the board when you lose, and steps aside when asked", async () => {
    const game = open()
    game.choose("level", "hard")
    game.choose("board", "4x4")
    game.choose("starter", "ai")
    await letTheAiMove()
    while (game.text("headline") === "Your move") {
      game.cells().find((cell) => !cell.dataset.side)!.click()
      await letTheAiMove()
    }
    const ending = game.root.querySelector<HTMLElement>('[data-part="ending"]')!
    expect(ending.hidden).toBe(true)
    await vi.advanceTimersByTimeAsync(1500)
    expect(ending.hidden).toBe(false)
    expect(game.text("ending-title")).toBe("You lost, dear")
    game.press("look")
    expect(ending.hidden).toBe(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(ending.hidden).toBe(true)
  })

  it("says nothing while paused", async () => {
    const game = open()
    game.app.setPaused(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(said(game.root)).toHaveLength(0)
    expect(vi.getTimerCount()).toBe(0)
    game.app.setPaused(false)
    await vi.advanceTimersByTimeAsync(1000)
    expect(said(game.root)).toHaveLength(1)
  })
})
