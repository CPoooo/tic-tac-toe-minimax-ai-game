/**
 * A match as plain data: the rules, who started, and the moves so far. Everything else
 * is worked out from those, so there is no second copy of the board to keep in step.
 */
import { Position, type Mark, type Rules } from "./engine/position"

export type Side = "you" | "ai"

export type Game = {
  readonly rules: Rules
  readonly starter: Side
  readonly moves: readonly number[]
}

export type Outcome =
  | { readonly kind: "playing"; readonly turn: Side }
  | { readonly kind: "won"; readonly by: Side; readonly line: readonly number[] }
  | { readonly kind: "draw" }

export function newGame(rules: Rules, starter: Side): Game {
  return { rules, starter, moves: [] }
}

export function other(side: Side): Side {
  return side === "you" ? "ai" : "you"
}

/** The starter plays X. */
export function sideOf(game: Game, mark: Mark): Side {
  return mark === 0 ? game.starter : other(game.starter)
}

export function outcome(game: Game): Outcome {
  const position = new Position(game.rules, game.moves)
  const line = position.winningLine()
  if (line && position.winner !== null) return { kind: "won", by: sideOf(game, position.winner), line }
  if (position.empties === 0) return { kind: "draw" }
  return { kind: "playing", turn: sideOf(game, position.turn) }
}

/** Plays a square, or returns the same game when that isn't allowed. */
export function play(game: Game, cell: number): Game {
  const onBoard = Number.isInteger(cell) && cell >= 0 && cell < game.rules.size ** 2
  if (!onBoard || game.moves.includes(cell) || outcome(game).kind !== "playing") return game
  return { ...game, moves: [...game.moves, cell] }
}

/** Your own moves sit at even places when you started, odd places when the AI did. */
function isYours(game: Game, index: number): boolean {
  return (index % 2 === 0) === (game.starter === "you")
}

/** Back to just before your last move, or the same game when you haven't moved. */
export function undo(game: Game): Game {
  const last = game.moves.findLastIndex((_, index) => isYours(game, index))
  return last < 0 ? game : { ...game, moves: game.moves.slice(0, last) }
}

/** The moves that were on the board when the AI last had to choose, or null if it hasn't yet. */
export function lastChoice(game: Game): readonly number[] | null {
  const last = game.moves.findLastIndex((_, index) => !isYours(game, index))
  return last < 0 ? null : game.moves.slice(0, last)
}
