/**
 * Minimax, with two optional accelerators that never change its answer.
 *
 * The rule is the one from the 2024 Python version: assume both sides play their best,
 * and pick the move whose worst case is best. This is the negamax spelling of it. What
 * is good for one side is exactly as bad for the other, so a single function covers
 * both by flipping the sign, instead of one branch that maximises and one that minimises.
 */
import { isDecided, type Position } from "./position"
import { BOUND, TranspositionTable } from "./table"

export type SearchOptions = {
  /** Alpha-beta: stop studying a move once it is provably worse than one already found. */
  pruning: boolean
  /** Transposition table: remember positions, because many move orders reach the same one. */
  memory: boolean
}

export type MoveScore = { readonly cell: number; readonly score: number }

/** What the search knew after looking `depth` moves ahead. */
export type Iteration = {
  readonly depth: number
  /** Positions looked at during this depth alone. */
  readonly positions: number
  /** An exact score for every legal move, from the mover's side. */
  readonly scores: readonly MoveScore[]
  /** True when every line was followed to the end of the game or to a forced result. */
  readonly complete: boolean
}

export type SearchLimits = {
  readonly maxDepth: number
  /** Asked now and then. Once it answers true, the unfinished depth is thrown away. */
  readonly outOfTime?: () => boolean
}

const INFINITY = 2_000_000
/** Positions between two looks at the clock. */
const CLOCK_INTERVAL = 2048
/** Puts the table's remembered move ahead of anything `urgency` can return. */
const REMEMBERED_FIRST = 1e9

class OutOfTime extends Error {}

export class Searcher {
  private positions = 0
  private outOfTime: () => boolean = () => false
  private readonly table: TranspositionTable | null

  constructor(
    private readonly position: Position,
    private readonly options: SearchOptions
  ) {
    this.table = options.memory ? new TranspositionTable() : null
  }

  /** Looks 1 move ahead, then 2, then 3, until it has the answer or hits a limit. */
  *deepen({ maxDepth, outOfTime = () => false }: SearchLimits): Generator<Iteration, void> {
    const deepest = Math.min(maxDepth, this.position.empties)
    for (let depth = 1; depth <= deepest; depth++) {
      // Depth 1 always finishes, so there is always a move to play.
      this.outOfTime = depth === 1 ? () => false : outOfTime
      let iteration: Iteration
      try {
        iteration = this.lookAhead(depth)
      } catch (error) {
        if (error instanceof OutOfTime) return
        throw error
      }
      yield iteration
      if (iteration.complete || isDecided(best(iteration.scores).score)) return
    }
  }

  /** One full search to a fixed depth. */
  lookAhead(depth: number): Iteration {
    const { position } = this
    const reached = Math.min(depth, position.empties)
    this.positions = 0
    const scores: MoveScore[] = []
    const played: number[] = []
    try {
      for (const cell of this.moves(-1)) {
        position.play(cell)
        played.push(cell)
        // A full window per move: slower than pruning between them, but every square gets a true score.
        scores.push({ cell, score: 0 - this.negamax(reached - 1, -INFINITY, INFINITY, played) })
        position.undo(cell)
        played.pop()
      }
    } catch (error) {
      while (played.length > 0) position.undo(played.pop()!)
      throw error
    }
    const complete = reached === position.empties || scores.every(({ score }) => isDecided(score))
    return { depth: reached, positions: this.positions, scores, complete }
  }

  private negamax(depth: number, alpha: number, beta: number, played: number[]): number {
    const { position, table } = this
    const { pruning } = this.options
    if (++this.positions % CLOCK_INTERVAL === 0 && this.outOfTime()) throw new OutOfTime()

    if (position.winner !== null) return position.lostScore()
    if (position.empties === 0) return 0
    if (pruning && position.dead) return 0
    if (depth === 0) return position.estimate()

    const slot = table ? table.find(position) : -1
    if (table && slot >= 0 && table.depth(slot) === depth) {
      const score = table.score(slot)
      const bound = table.bound(slot)
      if (bound === BOUND.exact) return score
      if (bound === BOUND.atLeast && score >= beta) return score
      if (bound === BOUND.atMost && score <= alpha) return score
    }

    let bestScore = -INFINITY
    let bestCell = -1
    let floor = alpha
    for (const cell of this.moves(table && slot >= 0 ? table.move(slot) : -1)) {
      position.play(cell)
      played.push(cell)
      const score = 0 - this.negamax(depth - 1, -beta, -floor, played)
      position.undo(cell)
      played.pop()
      if (score > bestScore) {
        bestScore = score
        bestCell = cell
      }
      if (pruning) {
        floor = Math.max(floor, score)
        // The other side already has a better option earlier on, so it will never allow this.
        if (floor >= beta) break
      }
    }

    table?.store(position, depth, bestScore, bestScore <= alpha ? BOUND.atMost : bestScore >= beta ? BOUND.atLeast : BOUND.exact, bestCell)
    return bestScore
  }

  /** Empty squares in board order for plain minimax, most promising first when pruning. */
  private moves(remembered: number): number[] {
    const { position } = this
    const cells: number[] = []
    for (let cell = 0; cell < position.squares; cell++) if (position.cells[cell] < 0) cells.push(cell)
    if (!this.options.pruning) return cells
    const rank = new Map(cells.map((cell) => [cell, cell === remembered ? REMEMBERED_FIRST : position.urgency(cell)]))
    return cells.sort((a, b) => rank.get(b)! - rank.get(a)!)
  }
}

/** The highest-scoring move. */
export function best(scores: readonly MoveScore[]): MoveScore {
  return scores.reduce((top, move) => (move.score > top.score ? move : top))
}

/** Every move that ties for best. The AI picks among these, so games don't repeat. */
export function bestMoves(scores: readonly MoveScore[]): number[] {
  const top = best(scores).score
  return scores.filter(({ score }) => score === top).map(({ cell }) => cell)
}
