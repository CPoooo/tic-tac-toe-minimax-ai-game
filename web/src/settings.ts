/** The choices a player can make, and reading them back safely. */
import { LEVELS, type Level } from "./engine/think"
import type { Rules } from "./engine/position"
import type { Side } from "./game"

export const BOARDS = {
  "3x3": { size: 3, run: 3 },
  "4x4": { size: 4, run: 3 },
  "5x5": { size: 5, run: 4 },
  "7x7": { size: 7, run: 5 },
} as const satisfies Record<string, Rules>
export type BoardName = keyof typeof BOARDS

export type Settings = {
  readonly board: BoardName
  readonly level: Level
  readonly starter: Side
  readonly pruning: boolean
  readonly memory: boolean
  /** Write the AI's scores on the board. */
  readonly scores: boolean
}

export const DEFAULTS: Settings = {
  board: "3x3",
  level: "medium",
  starter: "you",
  pruning: true,
  memory: true,
  scores: false,
}

const has = <T extends object>(table: T, key: unknown): key is keyof T => typeof key === "string" && Object.hasOwn(table, key)
const flag = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback)

/** Whatever is in storage, turned into valid settings. */
export function parseSettings(json: string | null): Settings {
  let saved: Record<string, unknown> = {}
  try {
    const value: unknown = JSON.parse(json ?? "{}")
    if (typeof value === "object" && value !== null) saved = value as Record<string, unknown>
  } catch {
    // Damaged storage is the same as none.
  }
  return {
    board: has(BOARDS, saved.board) ? saved.board : DEFAULTS.board,
    level: has(LEVELS, saved.level) ? saved.level : DEFAULTS.level,
    starter: saved.starter === "ai" ? "ai" : DEFAULTS.starter,
    pruning: flag(saved.pruning, DEFAULTS.pruning),
    memory: flag(saved.memory, DEFAULTS.memory),
    scores: flag(saved.scores, DEFAULTS.scores),
  }
}

/** Storage can be missing or full. The game works without it. */
export function loadSettings(key: string): Settings {
  try {
    return parseSettings(localStorage.getItem(key))
  } catch {
    return DEFAULTS
  }
}

export function saveSettings(key: string, settings: Settings): void {
  try {
    localStorage.setItem(key, JSON.stringify(settings))
  } catch {
    // Nothing to do: the choice still holds until the game is closed.
  }
}
