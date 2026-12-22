/** Runs a session: takes the player's choices, asks the engine, keeps the tally. */
import { Cancelled, Engine } from "../engine/client"
import { seededRandom } from "../engine/think"
import { lastChoice, newGame, outcome, play, undo, type Game, type Outcome } from "../game"
import { BOARDS, loadSettings, parseSettings, saveSettings, type Settings } from "../settings"
import { Sound } from "./sound"
import { View, type Action, type Snapshot, type Tally } from "./view"

export type AppOptions = {
  readonly root: ShadowRoot
  readonly createWorker: () => Worker
  readonly storageKey: string
  readonly sound: boolean
  readonly reducedMotion: boolean
  readonly seed: number
}

/** An instant reply feels like a glitch, so the AI's mark never lands sooner than this. */
const SHORTEST_THINK_MS = 450
const SEED_RANGE = 2 ** 31

/** Adds a finished game to the tally, or takes it back out when it is undone. */
function count(tally: Tally, result: Outcome, by: 1 | -1): Tally {
  if (result.kind === "playing") return tally
  if (result.kind === "draw") return { ...tally, draws: tally.draws + by }
  return result.by === "you" ? { ...tally, wins: tally.wins + by } : { ...tally, losses: tally.losses + by }
}

const NOTHING_THOUGHT = {
  thought: null,
  thoughtStones: 0,
  progress: null,
  hint: null,
  hinting: false,
  comparison: null,
  comparing: false,
} as const satisfies Partial<Snapshot>

export class App {
  private now: Snapshot
  private paused = false
  /** What the engine is busy with. One thing at a time. */
  private busy: "move" | "hint" | "compare" | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private readonly engine: Engine
  private readonly view: View
  private readonly sound: Sound
  private readonly random: () => number

  constructor(private readonly options: AppOptions) {
    this.engine = new Engine(options.createWorker)
    this.sound = new Sound(options.sound)
    this.random = seededRandom(options.seed)
    this.view = new View(options.root, {
      play: (cell) => this.playYours(cell),
      act: (action) => this.act(action),
      change: (name, value) => this.change(name, value),
    })
    this.view.setReducedMotion(options.reducedMotion)
    const settings = loadSettings(options.storageKey)
    const game = newGame(BOARDS[settings.board], settings.starter)
    this.now = { ...NOTHING_THOUGHT, settings, game, outcome: outcome(game), tally: { wins: 0, draws: 0, losses: 0 } }
    this.update({})
  }

  setPaused(paused: boolean): void {
    this.paused = paused
    this.view.setPaused(paused)
    this.sound.setPaused(paused)
    if (paused) this.stop()
    this.update({})
  }

  setSound(on: boolean): void {
    this.sound.setOn(on)
  }

  destroy(): void {
    this.paused = true
    this.stop()
    this.engine.destroy()
    this.sound.destroy()
  }

  /** The one way state changes. Afterwards, if it is the AI's turn, it starts thinking. */
  private update(change: Partial<Snapshot>): void {
    this.now = { ...this.now, ...change }
    this.view.render(this.now)
    const { outcome: result } = this.now
    if (result.kind === "playing" && result.turn === "ai" && !this.busy && !this.paused) void this.playAi()
  }

  /** Drops whatever the engine is doing. */
  private stop(): void {
    clearTimeout(this.timer)
    this.engine.cancel()
    this.busy = null
    this.now = { ...this.now, progress: null, hinting: false, comparing: false }
  }

  private start(settings: Settings): void {
    this.stop()
    this.show(newGame(BOARDS[settings.board], settings.starter), { ...NOTHING_THOUGHT, settings })
  }

  private show(game: Game, change: Partial<Snapshot>): void {
    this.update({ ...change, game, outcome: outcome(game) })
  }

  private playYours(cell: number): void {
    this.sound.unlock()
    const { game, outcome: before } = this.now
    if (before.kind !== "playing" || before.turn !== "you") return
    const after = play(game, cell)
    if (after === game) return
    this.stop()
    this.land(after, { hint: null })
  }

  /** Puts a move on the board, with its sound, and counts the game if that ended it. */
  private land(game: Game, change: Partial<Snapshot>): void {
    const mover = this.now.outcome.kind === "playing" ? this.now.outcome.turn : "you"
    const result = outcome(game)
    if (result.kind === "playing") this.sound.play(mover)
    else if (result.kind === "draw") this.sound.play("draw")
    else this.sound.play(result.by === "you" ? "win" : "lose")
    this.show(game, { ...change, tally: count(this.now.tally, result, 1) })
  }

  private async playAi(): Promise<void> {
    const { game, settings } = this.now
    const { level, pruning, memory } = settings
    this.busy = "move"
    try {
      const [thought] = await Promise.all([
        this.engine.ask({ kind: "move", ...game, level, options: { pruning, memory }, seed: this.nextSeed() }, (progress) =>
          this.update({ progress })
        ),
        this.wait(SHORTEST_THINK_MS),
      ])
      this.busy = null
      this.land(play(game, thought.cell), { thought, thoughtStones: game.moves.length, progress: null, comparison: null })
    } catch (error) {
      if (!(error instanceof Cancelled)) throw error
    }
  }

  private async askHint(): Promise<void> {
    this.stop()
    this.busy = "hint"
    this.update({ hinting: true, hint: null })
    try {
      const hint = await this.engine.ask({ kind: "hint", ...this.now.game, seed: this.nextSeed() })
      this.busy = null
      this.update({ hint, hinting: false })
    } catch (error) {
      if (!(error instanceof Cancelled)) throw error
    }
  }

  private async compare(): Promise<void> {
    // While the AI is choosing, its move comes first.
    if (this.busy === "move") return
    this.stop()
    this.busy = "compare"
    this.update({ comparing: true, comparison: null })
    const { game } = this.now
    try {
      const comparison = await this.engine.ask({ kind: "compare", rules: game.rules, moves: lastChoice(game) ?? [] })
      this.busy = null
      this.update({ comparison, comparing: false })
    } catch (error) {
      if (!(error instanceof Cancelled)) throw error
    }
  }

  private act(action: Action): void {
    this.sound.unlock()
    switch (action) {
      case "new":
        return this.start(this.now.settings)
      case "undo": {
        this.stop()
        const { game, tally, outcome: undone } = this.now
        return this.show(undo(game), { ...NOTHING_THOUGHT, tally: count(tally, undone, -1) })
      }
      case "hint":
        return void this.askHint()
      case "compare":
        return void this.compare()
    }
  }

  private change(name: string, value: string | boolean): void {
    this.sound.unlock()
    const before = this.now.settings
    const settings = parseSettings(JSON.stringify({ ...before, [name]: value }))
    saveSettings(this.options.storageKey, settings)
    if (settings.board !== before.board || settings.starter !== before.starter) this.start(settings)
    else this.update({ settings })
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.timer = setTimeout(resolve, ms)
    })
  }

  private nextSeed(): number {
    return Math.floor(this.random() * SEED_RANGE)
  }
}
