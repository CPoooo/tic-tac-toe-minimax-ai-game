import { describe, expect, it } from "vitest"
import { lastChoice, newGame, outcome, play, undo, type Game } from "../../src/game"
import { BOARDS, DEFAULTS, parseSettings } from "../../src/settings"

const three = (starter: Game["starter"], ...moves: number[]): Game => moves.reduce(play, newGame(BOARDS["3x3"], starter))

describe("a game", () => {
  it("knows whose turn it is, whoever started", () => {
    expect(outcome(three("you"))).toEqual({ kind: "playing", turn: "you" })
    expect(outcome(three("ai", 4))).toEqual({ kind: "playing", turn: "you" })
  })

  it("names the winner by side, not by mark", () => {
    expect(outcome(three("ai", 0, 3, 1, 4, 2))).toEqual({ kind: "won", by: "ai", line: [0, 1, 2] })
    expect(outcome(three("you", 0, 3, 1, 4, 2))).toMatchObject({ by: "you" })
  })

  it("counts a win on the very last square as a win", () => {
    expect(outcome(three("you", 0, 1, 2, 3, 4, 6, 5, 7, 8))).toMatchObject({ kind: "won", by: "you" })
  })

  it("ends in a draw on a full board", () => {
    expect(outcome(three("you", 0, 1, 2, 4, 3, 5, 7, 6, 8))).toEqual({ kind: "draw" })
  })

  it("ignores taken squares, squares off the board, and moves after the end", () => {
    const game = three("you", 0)
    for (const cell of [0, -1, 9, 1.5]) expect(play(game, cell)).toBe(game)
    const over = three("you", 0, 3, 1, 4, 2)
    expect(play(over, 8)).toBe(over)
  })
})

describe("undo", () => {
  it("goes back to your last choice, taking the AI's reply with it", () => {
    expect(undo(three("you", 4, 0)).moves).toEqual([])
    expect(undo(three("you", 4, 0, 8)).moves).toEqual([4, 0])
    expect(undo(three("ai", 4, 0, 8)).moves).toEqual([4])
  })

  it("does nothing before your first move", () => {
    const game = three("ai", 4)
    expect(undo(game)).toBe(game)
  })
})

describe("the AI's last choice", () => {
  it("is the board as it stood when it chose", () => {
    expect(lastChoice(three("you", 4))).toBeNull()
    expect(lastChoice(three("you", 4, 0))).toEqual([4])
    expect(lastChoice(three("you", 4, 0, 8))).toEqual([4])
    expect(lastChoice(three("ai", 4))).toEqual([])
  })
})

describe("saved settings", () => {
  it("come back as they were", () => {
    const saved = { ...DEFAULTS, board: "7x7", level: "max", starter: "ai", pruning: false, scores: true } as const
    expect(parseSettings(JSON.stringify(saved))).toEqual(saved)
  })

  it.each([null, "", "nonsense", "null", "[]", '{"board":"toString","level":"godlike","pruning":"no"}'])("fall back when storage holds %s", (json) => {
    expect(parseSettings(json)).toEqual(DEFAULTS)
  })
})
