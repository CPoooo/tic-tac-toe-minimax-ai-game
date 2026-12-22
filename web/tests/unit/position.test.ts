import { describe, expect, it } from "vitest"
import { geometry, isDecided, Position, type Rules } from "../../src/engine/position"
import { seededRandom } from "../../src/engine/think"

const BOARDS: Rules[] = [
  { size: 3, run: 3 },
  { size: 4, run: 3 },
  { size: 5, run: 4 },
  { size: 7, run: 5 },
]

/** Random legal games, the same ones every time. */
function randomGame(rules: Rules, random: () => number): number[] {
  const position = new Position(rules)
  const moves: number[] = []
  while (position.winner === null && position.empties > 0) {
    const empty = [...position.cells.keys()].filter((cell) => position.cells[cell] < 0)
    const move = empty[Math.floor(random() * empty.length)]
    position.play(move)
    moves.push(move)
  }
  return moves
}

const read = (position: Position) => ({
  cells: [...position.cells],
  estimate: position.estimate(),
  hash: position.hash,
  check: position.check,
  dead: position.dead,
  winner: position.winner,
  stones: position.stones,
  turn: position.turn,
})

describe("geometry", () => {
  it.each([
    [3, 3, 8],
    [4, 3, 24],
    [5, 4, 28],
    [7, 5, 60],
  ])("%ix%i with %i in a row has %i lines", (size, run, lines) => {
    expect(geometry({ size, run }).lines).toHaveLength(lines)
  })

  it("never wraps a line round the edge", () => {
    for (const rules of BOARDS) {
      for (const line of geometry(rules).lines) {
        const steps = line.slice(1).map((cell, i) => Math.abs((cell % rules.size) - (line[i] % rules.size)))
        expect(Math.max(...steps)).toBeLessThanOrEqual(1)
      }
    }
  })
})

describe("Position", () => {
  it("sees a win in a row, a column and both diagonals", () => {
    const wins = [
      [0, 3, 1, 4, 2],
      [0, 1, 3, 2, 6],
      [0, 1, 4, 2, 8],
      [2, 0, 4, 1, 6],
    ]
    for (const moves of wins) {
      const position = new Position({ size: 3, run: 3 }, moves)
      expect(position.winner).toBe(0)
      expect(position.winningLine()?.every((cell) => position.cells[cell] === 0)).toBe(true)
    }
  })

  it.each(BOARDS)("undoing a game on $size x $size retraces every step exactly", (rules) => {
    const random = seededRandom(7)
    for (let game = 0; game < 40; game++) {
      const moves = randomGame(rules, random)
      const position = new Position(rules)
      const states = moves.map((move) => {
        const before = read(position)
        position.play(move)
        return before
      })
      for (const move of moves.toReversed()) {
        position.undo(move)
        expect(read(position)).toEqual(states.pop())
      }
    }
  })

  it("gives the same position the same hash and estimate whatever the move order", () => {
    const one = new Position({ size: 5, run: 4 }, [12, 0, 6, 1])
    const two = new Position({ size: 5, run: 4 }, [6, 1, 12, 0])
    expect(read(one)).toEqual(read(two))
  })

  it("calls a board dead only when no line can still be completed", () => {
    // X O X / X O O / O X _  : every line holds both marks.
    const position = new Position({ size: 3, run: 3 }, [0, 1, 2, 4, 3, 5, 7, 6])
    expect(position.dead).toBe(true)
    expect(new Position({ size: 3, run: 3 }, [0, 1]).dead).toBe(false)
  })

  it("never lets an estimate pass for a proven result", () => {
    const random = seededRandom(3)
    for (let game = 0; game < 200; game++) {
      const position = new Position({ size: 7, run: 5 })
      for (const move of randomGame(position.rules, random)) {
        position.play(move)
        if (position.winner === null) expect(isDecided(position.estimate())).toBe(false)
      }
    }
  })
})
