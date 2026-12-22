import { describe, expect, it } from "vitest"
import { best, bestMoves, Searcher, type MoveScore } from "../../src/engine/search"
import { isDecided, Position, type Mark, type Rules } from "../../src/engine/position"
import { CONTENDERS, LEVELS, seededRandom } from "../../src/engine/think"

const THREE: Rules = { size: 3, run: 3 }
const FOUR: Rules = { size: 4, run: 3 }
const FIVE: Rules = { size: 5, run: 4 }
const SEVEN: Rules = { size: 7, run: 5 }
const PLAIN = { pruning: false, memory: false }
const FULL = { pruning: true, memory: true }

const inBoardOrder = (scores: readonly MoveScore[]) => [...scores].sort((a, b) => a.cell - b.cell)
const emptySquares = (position: Position) => [...position.cells.keys()].filter((cell) => position.cells[cell] < 0)

describe("plain minimax", () => {
  it("looks at all 549,945 positions of 3x3 and finds nine draws", () => {
    const look = new Searcher(new Position(THREE), PLAIN).lookAhead(9)
    expect(look.positions).toBe(549_945)
    expect(look.scores.map(({ score }) => score)).toEqual(Array(9).fill(0))
    expect(look.complete).toBe(true)
  })
})

describe("the shortcuts", () => {
  it("keep every score on 3x3 and cut the work to under 1%", () => {
    const [plain, memory, pruning, both] = CONTENDERS.map((options) => new Searcher(new Position(THREE), options).lookAhead(9))
    for (const look of [memory, pruning, both]) expect(inBoardOrder(look.scores)).toEqual(inBoardOrder(plain.scores))
    expect(both.positions).toBeLessThan(plain.positions / 100)
    expect(both.positions).toBeLessThan(pruning.positions)
    expect(both.positions).toBeLessThan(memory.positions)
  })

  it.each([
    [THREE, 40, 9],
    [FOUR, 25, 4],
    [FIVE, 12, 3],
    [SEVEN, 4, 3],
  ])("keep every score in random positions on $size x $size", (rules, games, depth) => {
    const random = seededRandom(11)
    for (let game = 0; game < games; game++) {
      const position = new Position(rules)
      const marks = Math.floor(random() * Math.min(10, position.squares - 2))
      for (let i = 0; i < marks && position.winner === null; i++) {
        const empty = emptySquares(position)
        position.play(empty[Math.floor(random() * empty.length)])
      }
      if (position.winner !== null) continue
      const looks = CONTENDERS.map((options) => inBoardOrder(new Searcher(position, options).lookAhead(depth).scores))
      for (const look of looks) expect(look).toEqual(looks[0])
    }
  })
})

/**
 * Plays the AI against every reply there is, and wherever several moves tie for best,
 * tries each of them. Returns how many of those games the AI lost.
 */
function gamesLost(depth: number, ai: Mark): number {
  const position = new Position(THREE)
  const choices = new Map<string, number[]>()
  const choose = () => {
    const key = position.cells.join()
    const known = choices.get(key)
    if (known) return known
    const moves = bestMoves(new Searcher(position, FULL).lookAhead(depth).scores)
    choices.set(key, moves)
    return moves
  }
  const explore = (): number => {
    if (position.winner !== null) return position.winner === ai ? 0 : 1
    if (position.empties === 0) return 0
    let lost = 0
    for (const move of position.turn === ai ? choose() : emptySquares(position)) {
      position.play(move)
      lost += explore()
      position.undo(move)
    }
    return lost
  }
  return explore()
}

describe("on 3x3, against every possible line of play", () => {
  it.each([
    ["hard", 0],
    ["hard", 1],
    ["max", 0],
    ["max", 1],
  ] as const)("%s never loses as mark %i", (level, mark) => {
    expect(gamesLost(LEVELS[level].depth, mark)).toBe(0)
  })

  it("one move of lookahead does lose, so the check can fail", () => {
    expect(gamesLost(1, 1)).toBeGreaterThan(0)
  })
})

describe("on 4x4", () => {
  it("whoever starts can force a win", () => {
    const { scores } = new Searcher(new Position(FOUR), FULL).lookAhead(5)
    const top = best(scores).score
    expect(isDecided(top)).toBe(true)
    expect(top).toBeGreaterThan(0)
  })
})

describe("looking deeper step by step", () => {
  it("takes a win now over a win later", () => {
    // X has 0 and 1, O has 3 and 4: X wins at 2 right away.
    const position = new Position(THREE, [0, 3, 1, 4])
    const looks = [...new Searcher(position, FULL).deepen({ maxDepth: Infinity })]
    expect(looks).toHaveLength(1)
    expect(best(looks[0].scores).cell).toBe(2)
  })

  it("holds out as long as it can when it is losing", () => {
    // O can't stop both threats, but must still block one.
    const position = new Position(THREE, [0, 1, 4, 8, 3])
    const { scores } = new Searcher(position, FULL).lookAhead(9)
    expect([5, 6]).toContain(best(scores).cell)
  })

  it("stops when time runs out, keeps the last finished look and tidies the board", () => {
    const position = new Position(SEVEN, [24, 25])
    const before = [...position.cells]
    let asked = 0
    const looks = [...new Searcher(position, FULL).deepen({ maxDepth: Infinity, outOfTime: () => ++asked > 3 })]
    expect(looks.length).toBeGreaterThan(0)
    expect(looks.at(-1)!.scores).toHaveLength(47)
    expect(looks.at(-1)!.complete).toBe(false)
    expect([...position.cells]).toEqual(before)
    expect(position.stones).toBe(2)
  })

  it("always has a move, even with no time at all", () => {
    const looks = [...new Searcher(new Position(SEVEN), PLAIN).deepen({ maxDepth: Infinity, outOfTime: () => true })]
    expect(looks[0].depth).toBe(1)
  })
})
