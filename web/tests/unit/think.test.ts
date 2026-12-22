import { describe, expect, it } from "vitest"
import { affordableDepth, answer, LEVELS, WORKER_EFFORT, type Level, type MoveRequest } from "../../src/engine/think"
import { BOARDS } from "../../src/settings"

const move = (change: Partial<MoveRequest>): MoveRequest => ({
  kind: "move",
  rules: BOARDS["5x5"],
  moves: [12],
  level: "hard",
  options: { pruning: true, memory: true },
  seed: 1,
  ...change,
})

describe("levels", () => {
  it.each([
    ["easy", 1],
    ["medium", 2],
    ["hard", 4],
  ] as const)("%s looks %i ahead", (level, depth) => {
    expect(answer(move({ level }), WORKER_EFFORT).last.depth).toBe(depth)
  })

  it("max goes deeper than hard within its time", () => {
    const start = performance.now()
    const thought = answer(move({ level: "max" }), { ...WORKER_EFFORT, moveMs: 500 })
    expect(thought.last.depth).toBeGreaterThan(LEVELS.hard.depth)
    expect(performance.now() - start).toBeLessThan(800)
  })

  it.each([
    ["easy", 1 / 3],
    ["medium", 1 / 8],
    ["hard", 0],
    ["max", 0],
  ] satisfies [Level, number][])("%s slips as often as it says", (level, rate) => {
    const games = 3000
    const slips = Array.from({ length: games }, (_, seed) =>
      answer(move({ level, seed, rules: BOARDS["3x3"], moves: [4, 0, 8, 2, 1] }), WORKER_EFFORT)
    ).filter(({ slipped }) => slipped).length
    expect(slips / games).toBeCloseTo(rate, 1)
  })

  it("plays the same move for the same seed", () => {
    expect(answer(move({ seed: 5 }), WORKER_EFFORT).cell).toBe(answer(move({ seed: 5 }), WORKER_EFFORT).cell)
  })

  it("reports each depth as it finishes", () => {
    const depths: number[] = []
    answer(move({}), WORKER_EFFORT, ({ depth }) => depths.push(depth))
    expect(depths).toEqual([1, 2, 3, 4])
  })
})

describe("comparing", () => {
  it("searches all of 3x3 four ways and agrees", () => {
    const comparison = answer({ kind: "compare", rules: BOARDS["3x3"], moves: [] }, WORKER_EFFORT)
    expect(comparison).toMatchObject({ depth: 9, complete: true, agree: true })
    expect(comparison.contenders[0].positions).toBe(549_945)
  })

  it.each(Object.values(BOARDS))("stays affordable on $size x $size", (rules) => {
    const comparison = answer({ kind: "compare", rules, moves: [0] }, { ...WORKER_EFFORT, comparePositions: 100_000 })
    expect(comparison.agree).toBe(true)
    expect(Math.max(...comparison.contenders.map(({ positions }) => positions))).toBeLessThanOrEqual(100_000)
  })

  it("picks the deepest look that fits", () => {
    expect(affordableDepth(9, 1_000_000)).toBe(9)
    expect(affordableDepth(49, 1_000_000)).toBe(3)
    expect(affordableDepth(49, 1)).toBe(1)
  })
})
