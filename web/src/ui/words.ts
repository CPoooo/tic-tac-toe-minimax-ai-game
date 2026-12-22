/** Everything the game says. Claims about the AI are made here and nowhere else. */
import { decidedAt, isDecided } from "../engine/position"
import type { Comparison, Level, Progress, Thought } from "../engine/think"
import { best, type SearchOptions } from "../engine/search"
import type { Game, Outcome } from "../game"
import { BOARDS, type Settings } from "../settings"

export const LEVEL_NAMES: Readonly<Record<Level, string>> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
  max: "Max",
}

const LEVEL_FACTS: Readonly<Record<Level, string>> = {
  easy: "The AI looks 1 move ahead and slips about 1 move in 3.",
  medium: "The AI looks 2 moves ahead and slips about 1 move in 8.",
  hard: "The AI looks 4 moves ahead.",
  max: "The AI looks as far ahead as it can in 3 seconds.",
}

const count = (n: number, noun: string) => `${n.toLocaleString("en-US")} ${noun}${n === 1 ? "" : "s"}`

/** Hard and Max are tested against every possible game on 3x3. No other pairing earns this claim. */
export function cannotLose({ board, level }: Settings): boolean {
  return board === "3x3" && (level === "hard" || level === "max")
}

function opening(settings: Settings): string {
  const goal = `Get ${BOARDS[settings.board].run} in a row.`
  if (cannotLose(settings)) return `${goal} The AI can't lose here, so a draw is a good result.`
  if (settings.board === "4x4" && settings.starter === "you") return `${goal} Whoever starts can force a win. Can you find it?`
  return `${goal} ${LEVEL_FACTS[settings.level]}`
}

function aboutThought({ slipped, last, positions }: Thought): string {
  if (slipped) return "That was a slip. It picked a random square."
  const { score } = best(last.scores)
  if (isDecided(score)) return score > 0 ? "It has found a forced win." : "It can see a way for you to win."
  if (last.complete) return "It searched to the end. With best play, this is a draw."
  return `It looked ${count(last.depth, "move")} ahead at ${count(positions, "position")}.`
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

export type Status = { readonly headline: string; readonly detail: string }

export function status({ settings, game, outcome, thought, progress, hint, hinting }: Moment): Status {
  if (outcome.kind === "draw") return { headline: "It's a draw", detail: "Neither side left an opening." }
  if (outcome.kind === "won") {
    return outcome.by === "you"
      ? { headline: "You win!", detail: thought?.slipped ? "It slipped, and you made it pay." : "You saw further than it did." }
      : { headline: "The AI wins", detail: "Undo takes you back to your last choice." }
  }
  if (outcome.turn === "ai") {
    const detail = progress ? `${count(progress.depth, "move")} ahead, ${count(progress.positions, "position")}` : "Looking ahead"
    return { headline: "Thinking…", detail }
  }
  if (hinting) return { headline: "Finding you a move…", detail: "Searching from your side" }
  if (hint) return { headline: `Try ${squareName(hint.cell, game.rules.size)}`, detail: aboutHint(hint) }
  return { headline: "Your move", detail: thought ? aboutThought(thought) : opening(settings) }
}

function aboutHint({ last }: Thought): string {
  const { score } = best(last.scores)
  if (isDecided(score)) return score > 0 ? "It leads to a forced win." : "The AI can force a win, but this holds out longest."
  if (last.complete) return "It holds the draw. Nothing here forces a win."
  return `It looks best ${count(last.depth, "move")} ahead. That isn't the end of the game.`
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
  const reach = complete ? "All four searched to the end of every game" : `All four looked ${count(depth, "move")} ahead`
  return agree ? `${reach} and gave every square the same score.` : `${reach}, but their scores differ. That is a bug.`
}
