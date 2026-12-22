/**
 * The board, as the search sees it.
 *
 * A position plays and undoes moves in place and keeps three things up to date as it
 * goes, so the search never rescans the board: how full every line is, a heuristic
 * score, and a hash for the transposition table.
 */

/** Which board to play on: `size` x `size` squares, `run` in a row to win. */
export type Rules = { readonly size: number; readonly run: number }

/** X always moves first. */
export type Mark = 0 | 1
export const X: Mark = 0
export const O: Mark = 1
export const EMPTY = -1

/** Any score beyond this is a proven win or loss rather than an estimate. */
export const DECIDED = 900_000
const WIN = 1_000_000

/** Each extra mark in a still-open line is worth this many times more. */
const LINE_GROWTH = 6

type Geometry = {
  readonly lines: readonly (readonly number[])[]
  readonly linesThrough: readonly (readonly number[])[]
}

/** Every line that wins on this board, and which lines pass through each square. */
export function geometry({ size, run }: Rules): Geometry {
  const lines: number[][] = []
  const directions = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ] as const
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      for (const [dRow, dCol] of directions) {
        const endRow = row + dRow * (run - 1)
        const endCol = col + dCol * (run - 1)
        if (endRow >= size || endCol >= size || endCol < 0) continue
        lines.push(Array.from({ length: run }, (_, i) => (row + dRow * i) * size + col + dCol * i))
      }
    }
  }
  const linesThrough = Array.from({ length: size * size }, (_, cell) =>
    lines.flatMap((line, index) => (line.includes(cell) ? [index] : []))
  )
  return { lines, linesThrough }
}

/** Fixed pseudo-random numbers (mulberry32), so hashes are the same on every run. */
function hashNumbers(count: number, seed: number): Int32Array {
  const numbers = new Int32Array(count)
  let state = seed
  for (let i = 0; i < count; i++) {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    numbers[i] = t ^ (t >>> 14)
  }
  return numbers
}

export class Position {
  readonly cells: Int8Array
  readonly lines: Geometry["lines"]
  /** Marks on the board. Also how far into the game this position is. */
  stones = 0
  turn: Mark = X
  winner: Mark | null = null
  /** Two independent 32-bit hashes: one picks the table slot, the other guards against clashes. */
  hash = 0
  check = 0

  private readonly linesThrough: Geometry["linesThrough"]
  /** Marks per line, for X and for O. */
  private readonly filled: readonly [Uint8Array, Uint8Array]
  /** Lines at least one side can still complete. At zero, the game can only be drawn. */
  private open: number
  /** Heuristic score from X's side. */
  private balance = 0
  private readonly worth: Int32Array
  private readonly hashes: Int32Array
  private readonly checks: Int32Array

  constructor(readonly rules: Rules, moves: readonly number[] = []) {
    const { lines, linesThrough } = geometry(rules)
    const squares = rules.size * rules.size
    this.lines = lines
    this.linesThrough = linesThrough
    this.cells = new Int8Array(squares).fill(EMPTY)
    this.filled = [new Uint8Array(lines.length), new Uint8Array(lines.length)]
    this.open = lines.length
    this.worth = Int32Array.from({ length: rules.run + 1 }, (_, n) => (n === 0 ? 0 : LINE_GROWTH ** (n - 1)))
    this.hashes = hashNumbers(squares * 2, 1)
    this.checks = hashNumbers(squares * 2, 2)
    for (const move of moves) this.play(move)
  }

  get squares(): number {
    return this.cells.length
  }

  get empties(): number {
    return this.cells.length - this.stones
  }

  /** Nobody can win any more, even if squares are left. */
  get dead(): boolean {
    return this.open === 0
  }

  play(cell: number): void {
    const mark = this.turn
    const mine = this.filled[mark]
    const theirs = this.filled[mark ^ 1]
    const sign = mark === X ? 1 : -1
    for (const line of this.linesThrough[cell]) {
      const before = mine[line]++
      if (theirs[line] === 0) {
        this.balance += sign * (this.worth[before + 1] - this.worth[before])
        if (before + 1 === this.rules.run) this.winner = mark
      } else if (before === 0) {
        // This mark just closed a line that only the other side was building.
        this.balance += sign * this.worth[theirs[line]]
        this.open--
      }
    }
    this.cells[cell] = mark
    this.stones++
    this.toggle(cell, mark)
  }

  undo(cell: number): void {
    const mark = this.cells[cell] as Mark
    const mine = this.filled[mark]
    const theirs = this.filled[mark ^ 1]
    const sign = mark === X ? 1 : -1
    for (const line of this.linesThrough[cell]) {
      const after = --mine[line]
      if (theirs[line] === 0) {
        this.balance -= sign * (this.worth[after + 1] - this.worth[after])
      } else if (after === 0) {
        this.balance -= sign * this.worth[theirs[line]]
        this.open++
      }
    }
    this.cells[cell] = EMPTY
    this.stones--
    this.winner = null
    this.toggle(cell, mark)
  }

  private toggle(cell: number, mark: Mark): void {
    this.turn = (this.turn ^ 1) as Mark
    this.hash ^= this.hashes[cell * 2 + mark]
    this.check ^= this.checks[cell * 2 + mark]
  }

  /**
   * How good this looks for the side to move, without looking ahead. A line only one
   * side has marks in counts for that side, more the fuller it is.
   */
  estimate(): number {
    return this.turn === X ? this.balance : -this.balance
  }

  /**
   * The score of a game the side to move has just lost. Counting marks makes an early
   * loss worse than a late one, so the AI wins fast and loses slowly. The count belongs
   * to the position, not to the path that reached it, so table entries stay valid.
   */
  lostScore(): number {
    return this.stones - WIN
  }

  /** How much is going on around a square: good squares first makes pruning bite. */
  urgency(cell: number): number {
    const mine = this.filled[this.turn]
    const theirs = this.filled[this.turn ^ 1]
    let total = 0
    for (const line of this.linesThrough[cell]) {
      if (theirs[line] === 0) total += 2 * this.worth[mine[line] + 1]
      else if (mine[line] === 0) total += this.worth[theirs[line] + 1]
    }
    return total
  }

  /** The squares of the winning line, or null. */
  winningLine(): readonly number[] | null {
    const { winner } = this
    if (winner === null) return null
    return this.lines.find((line) => line.every((cell) => this.cells[cell] === winner)) ?? null
  }
}

export function isDecided(score: number): boolean {
  return Math.abs(score) > DECIDED
}

/** How many marks will be on the board when a decided game ends. */
export function decidedAt(score: number): number {
  return WIN - Math.abs(score)
}
