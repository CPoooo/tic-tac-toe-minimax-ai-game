/** What the game asks of the search: a move, a hint, or a comparison. */
import { bestMoves, Searcher, type Iteration, type SearchOptions } from "./search"
import { Position, type Rules } from "./position"

export type Level = "easy" | "medium" | "hard" | "max"

type LevelPlan = {
  /** Moves it looks ahead. */
  readonly depth: number
  /** How often it plays a random square instead. */
  readonly slips: number
}

export const LEVELS: Readonly<Record<Level, LevelPlan>> = {
  easy: { depth: 1, slips: 1 / 3 },
  medium: { depth: 2, slips: 1 / 8 },
  hard: { depth: 4, slips: 0 },
  max: { depth: Infinity, slips: 0 },
}

/** How much work is acceptable, which depends on whether anything else has to stay responsive. */
export type Effort = {
  readonly moveMs: number
  readonly hintMs: number
  /** Most positions the plain search may need in a comparison. */
  readonly comparePositions: number
}
export const WORKER_EFFORT: Effort = { moveMs: 3000, hintMs: 1000, comparePositions: 1_000_000 }
/** Without a worker the page itself is waiting, so stay under one long frame. */
export const MAIN_THREAD_EFFORT: Effort = { moveMs: 40, hintMs: 40, comparePositions: 20_000 }

export type Table = { readonly rules: Rules; readonly moves: readonly number[] }

export type MoveRequest = Table & {
  readonly kind: "move"
  readonly level: Level
  readonly options: SearchOptions
  readonly seed: number
}
export type HintRequest = Table & { readonly kind: "hint"; readonly seed: number }
export type CompareRequest = Table & { readonly kind: "compare" }
export type Request = MoveRequest | HintRequest | CompareRequest

export type Progress = { readonly depth: number; readonly positions: number }

export type Thought = {
  readonly cell: number
  /** It played a random square on purpose, as the easier levels do. */
  readonly slipped: boolean
  /** Positions looked at over every depth. */
  readonly positions: number
  /** The deepest finished look. */
  readonly last: Iteration
}

export type Contender = { readonly options: SearchOptions; readonly positions: number }
export type Comparison = {
  readonly depth: number
  /** The search reached the end of every game. */
  readonly complete: boolean
  readonly contenders: readonly Contender[]
  /** All four gave every square the same score. */
  readonly agree: boolean
}

export type Answer<R extends Request> = R extends CompareRequest ? Comparison : Thought

/** A small seeded generator (mulberry32), so a test can replay the same game. */
export function seededRandom(seed: number): () => number {
  let state = seed | 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)]
}

type SearchPlan = {
  readonly plan: LevelPlan
  readonly options: SearchOptions
  readonly budgetMs: number
  readonly seed: number
}

function think(table: Table, { plan, options, budgetMs, seed }: SearchPlan, report: (progress: Progress) => void): Thought {
  const random = seededRandom(seed)
  const deadline = performance.now() + budgetMs
  const position = new Position(table.rules, table.moves)
  let last: Iteration | null = null
  let positions = 0
  const looks = new Searcher(position, options).deepen({
    maxDepth: plan.depth,
    outOfTime: () => performance.now() > deadline,
  })
  for (const iteration of looks) {
    last = iteration
    positions += iteration.positions
    report({ depth: iteration.depth, positions })
  }
  if (!last) throw new Error("Asked for a move on a full board")
  const slipped = random() < plan.slips
  const cell = slipped ? pick(last.scores, random).cell : pick(bestMoves(last.scores), random)
  return { cell, slipped, positions, last }
}

const BOTH: SearchOptions = { pruning: true, memory: true }
export const CONTENDERS: readonly SearchOptions[] = [
  { pruning: false, memory: false },
  { pruning: false, memory: true },
  { pruning: true, memory: false },
  BOTH,
]

/** The deepest look plain minimax can finish without going past `limit` positions. */
export function affordableDepth(empties: number, limit: number): number {
  let level = 1
  let total = 0
  for (let depth = 1; depth <= empties; depth++) {
    level *= empties - depth + 1
    total += level
    if (total > limit) return Math.max(1, depth - 1)
  }
  return empties
}

function compare({ rules, moves }: Table, limit: number): Comparison {
  const position = new Position(rules, moves)
  const depth = affordableDepth(position.empties, limit)
  const runs = CONTENDERS.map((options) => ({ options, look: new Searcher(position, options).lookAhead(depth) }))
  const answers = runs.map(({ look }) =>
    [...look.scores]
      .sort((a, b) => a.cell - b.cell)
      .map(({ score }) => score)
      .join()
  )
  return {
    depth,
    complete: runs[0].look.complete,
    contenders: runs.map(({ options, look }) => ({ options, positions: look.positions })),
    agree: answers.every((answer) => answer === answers[0]),
  }
}

export function answer<R extends Request>(request: R, effort: Effort, report?: (progress: Progress) => void): Answer<R>
export function answer(request: Request, effort: Effort, report: (progress: Progress) => void = () => {}): Thought | Comparison {
  switch (request.kind) {
    case "move": {
      const { level, options, seed } = request
      return think(request, { plan: LEVELS[level], options, budgetMs: effort.moveMs, seed }, report)
    }
    case "hint":
      return think(request, { plan: LEVELS.max, options: BOTH, budgetMs: effort.hintMs, seed: request.seed }, report)
    case "compare":
      return compare(request, effort.comparePositions)
  }
}
