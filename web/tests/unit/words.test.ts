import { describe, expect, it } from "vitest"
import { newGame, outcome } from "../../src/game"
import { BOARDS, DEFAULTS, type BoardName, type Settings } from "../../src/settings"
import { LEVELS, type Level } from "../../src/engine/think"
import { aboutOpponent, cannotLose, shortScore, status } from "../../src/ui/words"

const opening = (change: Partial<Settings>) => {
  const settings = { ...DEFAULTS, ...change }
  const game = newGame(BOARDS[settings.board], settings.starter)
  return status({ settings, game, outcome: outcome(game), thought: null, progress: null, hint: null, hinting: false }).detail
}

describe("claims about the AI", () => {
  it("say it can't lose only for Hard and Max on 3x3", () => {
    const claimed = (Object.keys(BOARDS) as BoardName[]).flatMap((board) =>
      (Object.keys(LEVELS) as Level[]).filter((level) => cannotLose({ ...DEFAULTS, board, level })).map((level) => `${board} ${level}`)
    )
    expect(claimed).toEqual(["3x3 hard", "3x3 max"])
    expect(aboutOpponent({ ...DEFAULTS, level: "max" })).toContain("can't lose")
    expect(aboutOpponent({ ...DEFAULTS, level: "medium" })).toContain("slips")
    expect(aboutOpponent({ ...DEFAULTS, board: "7x7", level: "max" })).not.toMatch(/lose|unbeatable/)
  })

  it("name the goal for each board", () => {
    expect(opening({ board: "5x5" })).toContain("4 in a row")
    expect(opening({ board: "7x7" })).toContain("5 in a row")
  })
})

describe("short scores", () => {
  const winAt = (stones: number) => 1_000_000 - stones

  it("count the winner's own moves", () => {
    expect(shortScore(winAt(5), 4, false)).toBe("W1")
    expect(shortScore(winAt(7), 4, false)).toBe("W2")
    expect(shortScore(-winAt(6), 4, false)).toBe("L1")
    expect(shortScore(-winAt(8), 4, false)).toBe("L2")
  })

  it("tell a certain draw from an even estimate", () => {
    expect(shortScore(0, 4, true)).toBe("=")
    expect(shortScore(0, 4, false)).toBe("0")
    expect(shortScore(12, 4, false)).toBe("+12")
    expect(shortScore(-7, 4, false)).toBe("−7")
  })
})
