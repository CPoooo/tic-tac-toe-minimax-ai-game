/** Everything the game itself says. What the opponents say is in opponents.ts. */
import { decidedAt, isDecided } from "../engine/position"
import type { Comparison, Level, Progress, Thought } from "../engine/think"
import { best, type SearchOptions } from "../engine/search"
import type { Game, Outcome } from "../game"
import { OPPONENTS } from "../opponents"
import { BOARDS, type Settings } from "../settings"

export const LEVEL_NAMES: Readonly<Record<Level, string>> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
  max: "Max",
}

const LEVEL_FACTS: Readonly<Record<Level, string>> = {
  easy: "looks 1 move ahead and slips about 1 move in 3.",
  medium: "looks 2 moves ahead and slips about 1 move in 8.",
  hard: "looks 4 moves ahead.",
  max: "looks as far ahead as it can in 3 seconds.",
}

const SHORT_NUMBER = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 })
const boardsSeen = (n: number) => `${SHORT_NUMBER.format(n)} board${n === 1 ? "" : "s"}`

/** Hard and Max are tested against every possible game on 3x3. No other pairing earns this claim. */
export function cannotLose({ board, level }: Settings): boolean {
  return board === "3x3" && (level === "hard" || level === "max")
}

/** The plain facts about this opponent on this board, with no attitude. */
export function aboutOpponent(settings: Settings): string {
  const fact = `${OPPONENTS[settings.level].name} ${LEVEL_FACTS[settings.level]}`
  if (cannotLose(settings)) return `${fact} It can't lose on 3×3, so the best you can do is a draw.`
  if (settings.board === "4x4") return `${fact} On 4×4, whoever starts can force a win.`
  return fact
}

export type Moment = {
  readonly settings: Settings
  readonly game: Game
  readonly outcome: Outcome
  readonly thought: Thought | null
  readonly progress: Progress | null
  readonly hint: Thought | null
  readonly hinting: boolean
}

/** `detail` shares one line with `headline` on a phone, so keep it to a few words. */
export type Status = { readonly headline: string; readonly detail: string }

export function status({ settings, game, outcome, thought, progress, hint, hinting }: Moment): Status {
  if (outcome.kind === "draw") return { headline: "It's a draw", detail: "nobody gets a line" }
  if (outcome.kind === "won") {
    return outcome.by === "you"
      ? { headline: "You won", detail: "in a row, fair and square" }
      : { headline: "You lost", detail: "Undo goes back a move" }
  }
  if (outcome.turn === "ai") {
    return { headline: "Thinking…", detail: progress ? `${progress.depth} ahead, ${boardsSeen(progress.positions)}` : "" }
  }
  if (hinting) return { headline: "Finding you a move…", detail: "" }
  if (hint) return { headline: `Try ${squareName(hint.cell, game.rules.size)}`, detail: aboutHint(hint) }
  return { headline: "Your move", detail: thought ? aboutThought(thought) : `${BOARDS[settings.board].run} in a row wins` }
}

function aboutThought({ slipped, last, positions }: Thought): string {
  if (slipped) return "that was a slip"
  const { score } = best(last.scores)
  if (isDecided(score)) return score > 0 ? "it has a forced win" : "you have a forced win"
  if (last.complete) return "heading for a draw"
  return `it saw ${last.depth} ahead, ${boardsSeen(positions)}`
}

function aboutHint({ last }: Thought): string {
  const { score } = best(last.scores)
  if (isDecided(score)) return score > 0 ? "forces a win" : "holds out longest"
  return last.complete ? "holds the draw" : `best ${last.depth} ahead`
}

/** The big words when a game ends. */
export function endingTitle(settings: Settings, outcome: Outcome): string {
  const { endings } = OPPONENTS[settings.level]
  if (outcome.kind === "won") return outcome.by === "ai" ? endings.lost : endings.won
  return (cannotLose(settings) && endings.drawSure) || endings.draw
}

export function squareName(cell: number, size: number): string {
  return `row ${Math.floor(cell / size) + 1}, column ${(cell % size) + 1}`
}

/**
 * A score small enough for a square. `stones` is how many marks were on the board when
 * the AI chose. W2 means it wins with its 2nd move from there, L1 that you win with your 1st.
 */
export function shortScore(score: number, stones: number, complete: boolean): string {
  if (isDecided(score)) return `${score > 0 ? "W" : "L"}${Math.ceil((decidedAt(score) - stones) / 2)}`
  if (complete) return "="
  return score > 0 ? `+${score}` : score < 0 ? `−${-score}` : "0"
}

export function contenderName({ pruning, memory }: SearchOptions): string {
  if (pruning && memory) return "Both"
  if (pruning) return "Skipping hopeless moves"
  if (memory) return "Remembering positions"
  return "Plain minimax"
}

export function aboutComparison({ agree, complete, depth }: Comparison): string {
  const reach = complete ? "All four searched to the end of every game" : `All four looked ${depth} ${depth === 1 ? "move" : "moves"} ahead`
  return agree ? `${reach} and gave every square the same score.` : `${reach}, but their scores differ. That is a bug.`
}
