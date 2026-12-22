/**
 * The transposition table: a fixed-size cache of positions already searched.
 *
 * Typed arrays rather than a Map, so a million lookups allocate nothing. A newer
 * position overwrites an older one that lands in the same slot.
 */
import type { Position } from "./position"

/** Pruning can stop early, and then the score is only a limit on the true one. */
export const BOUND = { none: 0, exact: 1, atLeast: 2, atMost: 3 } as const
export type Bound = (typeof BOUND)[keyof typeof BOUND]

const SLOTS = 2 ** 19

export class TranspositionTable {
  private readonly checks = new Int32Array(SLOTS)
  private readonly scores = new Int32Array(SLOTS)
  private readonly depths = new Uint8Array(SLOTS)
  private readonly bounds = new Uint8Array(SLOTS)
  private readonly movesPlayed = new Uint8Array(SLOTS)

  /** The slot holding this exact position, or -1. */
  find(position: Position): number {
    const slot = position.hash & (SLOTS - 1)
    return this.bounds[slot] !== BOUND.none && this.checks[slot] === position.check ? slot : -1
  }

  store(position: Position, depth: number, score: number, bound: Bound, move: number): void {
    const slot = position.hash & (SLOTS - 1)
    this.checks[slot] = position.check
    this.scores[slot] = score
    this.depths[slot] = depth
    this.bounds[slot] = bound
    this.movesPlayed[slot] = move
  }

  score(slot: number): number {
    return this.scores[slot]
  }

  depth(slot: number): number {
    return this.depths[slot]
  }

  bound(slot: number): Bound {
    return this.bounds[slot] as Bound
  }

  move(slot: number): number {
    return this.movesPlayed[slot]
  }
}
