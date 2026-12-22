/** Works out what the opponent has to talk about, and picks the words. */
import { decidedAt, isDecided, Position } from "./engine/position"
import { best } from "./engine/search"
import type { Level, Thought } from "./engine/think"
import { outcome, sideOf, type Game, type Side } from "./game"
import { OPPONENTS, type Cue, type Speech } from "./opponents"

export type Mood = "calm" | "pleased" | "upset" | "drowsy" | "asleep"

const MOODS: Readonly<Partial<Record<Cue, Mood>>> = {
  greetSure: "pleased",
  winning: "pleased",
  countdown: "pleased",
  block: "pleased",
  missedWin: "pleased",
  missedBlock: "pleased",
  fork: "pleased",
  win: "pleased",
  winAgain: "pleased",
  hint: "pleased",
  undo: "pleased",
  slip: "upset",
  worried: "upset",
  denied: "upset",
  loss: "upset",
  drawSure: "upset",
  wake: "upset",
  waiting: "drowsy",
}

export function moodFor(cue: Cue): Mood {
  return MOODS[cue] ?? "calm"
}

/** The empty squares that would finish a line for `side`. */
export function winningSquares({ rules, moves, starter }: Game, side: Side): number[] {
  const { cells, lines } = new Position(rules, moves)
  const mark = side === starter ? 0 : 1
  const squares = lines.flatMap((line) => {
    const gaps = line.filter((cell) => cells[cell] !== mark)
    return gaps.length === 1 && cells[gaps[0]] < 0 ? gaps : []
  })
  return [...new Set(squares)]
}

export type Remark = {
  readonly cue: Cue
  /** The square it is about, if it is about one. */
  readonly square?: number
}

const without = (game: Game, last: number): Game => ({ ...game, moves: game.moves.slice(0, game.moves.length - last) })

/** Your latest move, and the board it was made on, if you have made one. */
function yourLast(game: Game): { cell: number; board: Game } | null {
  for (let back = 1; back <= Math.min(2, game.moves.length); back++) {
    const index = game.moves.length - back
    if (sideOf(game, (index % 2) as 0 | 1) === "you") return { cell: game.moves[index], board: without(game, back) }
  }
  return null
}

/** How you lost: you left a win or its winning square, or it had two and you could only stop one. */
function howYouLost(game: Game): Remark | null {
  const yours = yourLast(game)
  if (!yours) return null
  const [missed] = winningSquares(yours.board, "you")
  if (missed !== undefined) return { cue: "missedWin", square: missed }
  const threats = winningSquares(yours.board, "ai")
  return threats.length > 1 ? { cue: "fork" } : { cue: "missedBlock", square: threats[0] }
}

/** What to say about a finished game, in order. `losses` counts yours to this opponent, this one included. */
export function endingRemarks(game: Game, losses: number, sure: boolean): readonly Remark[] {
  const result = outcome(game)
  if (result.kind === "playing") throw new Error("The game isn't over")
  if (result.kind === "draw") return [{ cue: sure ? "drawSure" : "draw" }]
  if (result.by === "you") return [{ cue: "loss" }]
  const how = howYouLost(game)
  const gloat: Remark = { cue: losses >= 3 && losses % 2 === 1 ? "winAgain" : "win" }
  return how ? [how, gloat] : [gloat]
}

/** What to say about the AI's own move, when the game goes on. `before` is the board it moved on. */
export function moveRemark(before: Game, { cell, slipped, last }: Thought, alreadyCalled: boolean): Remark {
  if (slipped) return { cue: "slip" }
  const { score } = best(last.scores)
  if (isDecided(score) && score > 0) return { cue: alreadyCalled ? "countdown" : "winning" }
  const yours = yourLast(before)
  if (yours && winningSquares(yours.board, "you").includes(cell)) return { cue: "missedWin", square: cell }
  if (isDecided(score)) return { cue: "worried" }
  if (winningSquares(before, "you").includes(cell)) return { cue: "block" }
  if (yours && winningSquares(yours.board, "ai").includes(yours.cell)) return { cue: "denied" }
  return { cue: "chatter" }
}

export type Facts = {
  readonly thought: Thought | null
  /** Marks on the board when the AI had that thought. */
  readonly stones: number
  readonly losses: number
  /** A square, in words. */
  readonly where?: string
}

const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"]
const amount = (n: number, noun: string) => `${NUMBERS[n] ?? n.toLocaleString("en-US")} ${noun}${n === 1 ? "" : "s"}`

/** How many more moves the AI needs to win after the one it just played, or 0 if that isn't proved. */
export function movesToWin(thought: Thought, stones: number): number {
  const { score } = best(thought.last.scores)
  return isDecided(score) && score > 0 ? Math.ceil((decidedAt(score) - stones) / 2) - 1 : 0
}

/** Puts the real numbers in, or returns null when a line needs one there isn't. */
function fill(line: string, { thought, stones, losses, where }: Facts): string | null {
  const toCome = thought ? movesToWin(thought, stones) : 0
  const values: Readonly<Record<string, string | null | undefined>> = {
    positions: thought && amount(thought.positions, "position"),
    depth: thought && amount(thought.last.depth, "move"),
    moves: toCome > 0 ? amount(toCome, "move") : null,
    losses: NUMBERS[losses] ?? String(losses),
    where,
  }
  let missing = false
  const text = line.replace(/\{(\w+)\}/g, (_, name: string) => {
    missing ||= !values[name]
    return values[name] ?? ""
  })
  if (missing) return null
  return text.replace(/(^|[.!?] )([a-z])/g, (_, start: string, letter: string) => start + letter.toUpperCase())
}

function fillAll(speech: Speech, facts: Facts): readonly string[] | null {
  const lines = (typeof speech === "string" ? [speech] : speech).map((line) => fill(line, facts))
  return lines.every((line) => line !== null) ? lines : null
}

export class Banter {
  /** What has been said. A joke only comes round again once its whole set has been told. */
  private readonly told = new Set<Speech>()

  constructor(private readonly random: () => number) {}

  /** One line, or a few to send one after another. */
  say(level: Level, cue: Cue, facts: Facts): readonly string[] {
    const { lines } = OPPONENTS[level]
    const usable = (lines[cue] ?? lines.chatter).filter((speech) => fillAll(speech, facts))
    let fresh = usable.filter((speech) => !this.told.has(speech))
    if (fresh.length === 0) {
      usable.forEach((speech) => this.told.delete(speech))
      fresh = usable
    }
    // A running joke only works in order.
    const speech = fresh[cue === "saga" ? 0 : Math.floor(this.random() * fresh.length)]
    this.told.add(speech)
    return fillAll(speech, facts)!
  }
}
