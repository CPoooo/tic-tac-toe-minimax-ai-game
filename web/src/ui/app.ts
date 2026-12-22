/** Runs a session: takes the player's choices, asks the engine, keeps the tally. */
import { Banter, endingRemarks, moodFor, moveRemark, movesToWin, type Remark } from "../banter"
import { Conversation, EMPTY_CHAT } from "../conversation"
import { Cancelled, Engine } from "../engine/client"
import { seededRandom, type Thought } from "../engine/think"
import { lastChoice, newGame, outcome, play, undo, type Game, type Outcome } from "../game"
import { Patience, type Stage } from "../patience"
import { BOARDS, loadSettings, parseSettings, saveSettings, type Settings } from "../settings"
import { Sound } from "./sound"
import { View, type Action, type Snapshot, type Tally } from "./view"
import { cannotLose, squareName } from "./words"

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
/** Time to see the winning line before the ending covers it. */
const ENDING_DELAY_MS = 1100
/** How often it remarks on a move with nothing special about it. Silence keeps the rest funny. */
const CHATTER_RATE = 0.4
/** This many undos in a row bore anyone to sleep. */
const UNDOS_TO_SLEEP = 3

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
  mood: "calm",
  ending: false,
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
  /** Separate from `random`, so what gets said can't change which moves get played. */
  private readonly jokes: () => number
  private readonly banter: Banter
  private readonly conversation: Conversation
  private readonly patience: Patience
  private endingTimer: ReturnType<typeof setTimeout> | undefined
  /** Games started and lost against the opponent now playing. */
  private gamesMet = 0
  private lossesToThem = 0
  /** It has already told you that you've lost this game. */
  private called = false
  private undosInARow = 0

  constructor(private readonly options: AppOptions) {
    this.engine = new Engine(options.createWorker)
    this.sound = new Sound(options.sound)
    this.random = seededRandom(options.seed)
    this.jokes = seededRandom(options.seed + 1)
    this.banter = new Banter(this.jokes)
    this.conversation = new Conversation((chat) => this.update({ chat }))
    this.patience = new Patience((stage) => this.losePatience(stage))
    this.view = new View(options.root, {
      play: (cell) => this.playYours(cell),
      act: (action) => this.act(action),
      change: (name, value) => this.change(name, value),
    })
    this.view.setReducedMotion(options.reducedMotion)
    const settings = loadSettings(options.storageKey)
    const game = newGame(BOARDS[settings.board], settings.starter)
    this.now = { ...NOTHING_THOUGHT, settings, game, outcome: outcome(game), tally: { wins: 0, draws: 0, losses: 0 }, chat: EMPTY_CHAT }
    this.greet()
    this.update({})
  }

  setPaused(paused: boolean): void {
    this.paused = paused
    this.view.setPaused(paused)
    this.sound.setPaused(paused)
    this.conversation.setPaused(paused)
    if (paused) {
      this.stop()
      if (this.endingTimer) this.showEnding()
    }
    this.update({})
    if (!paused) this.awaitYou()
  }

  setSound(on: boolean): void {
    this.sound.setOn(on)
  }

  destroy(): void {
    this.paused = true
    this.stop()
    this.dropEnding()
    this.conversation.destroy()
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
    this.patience.stop()
    this.engine.cancel()
    this.busy = null
    this.now = { ...this.now, progress: null, hinting: false, comparing: false }
  }

  private start(settings: Settings): void {
    this.stop()
    this.dropEnding()
    this.called = false
    this.undosInARow = 0
    this.show(newGame(BOARDS[settings.board], settings.starter), { ...NOTHING_THOUGHT, settings })
    this.greet()
  }

  /** Says hello the first time, and picks up its running joke after that. */
  private greet(): void {
    this.gamesMet++
    if (this.gamesMet > 1) this.remark({ cue: "saga" })
    else this.remark({ cue: cannotLose(this.now.settings) ? "greetSure" : "greet" })
    this.awaitYou()
  }

  private remark(remark: Remark, thought: Thought | null = null, stones = 0): void {
    this.speak([remark], thought, stones)
  }

  private speak(remarks: readonly Remark[], thought: Thought | null, stones: number): void {
    const { settings, game } = this.now
    this.update({ mood: moodFor(remarks[remarks.length - 1].cue) })
    this.conversation.say(
      remarks.flatMap(({ cue, square }) => {
        const where = square === undefined ? undefined : squareName(square, game.rules.size)
        return this.banter.say(settings.level, cue, { thought, stones, losses: this.lossesToThem, where })
      })
    )
  }

  private awaitYou(): void {
    const { outcome: result, mood } = this.now
    if (!this.paused && mood !== "asleep" && result.kind === "playing" && result.turn === "you") this.patience.restart()
  }

  private losePatience(stage: Stage): void {
    if (stage === "drowsy") return this.remark({ cue: "waiting" })
    this.conversation.hush()
    this.update({ mood: "asleep" })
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
    this.undosInARow = 0
    if (this.now.mood === "asleep") this.remark({ cue: "wake" })
    else this.update({ mood: "calm" })
    this.land(after, { hint: null })
  }

  /** Puts a move on the board, with its sound, and counts the game if that ended it. */
  private land(game: Game, change: Partial<Snapshot>): void {
    const mover = this.now.outcome.kind === "playing" ? this.now.outcome.turn : "you"
    const result = outcome(game)
    if (result.kind === "playing") this.sound.play(mover)
    else if (result.kind === "draw") this.sound.play("draw")
    else this.sound.play(result.by === "you" ? "win" : "lose")
    if (result.kind === "won" && result.by === "ai") this.lossesToThem++
    this.show(game, { ...change, tally: count(this.now.tally, result, 1) })
    if (result.kind !== "playing") this.finish(game)
  }

  private finish(game: Game): void {
    const { settings, thought, thoughtStones } = this.now
    this.speak(endingRemarks(game, this.lossesToThem, cannotLose(settings)), thought, thoughtStones)
    this.endingTimer = setTimeout(() => this.showEnding(), ENDING_DELAY_MS)
  }

  private showEnding(): void {
    this.dropEnding()
    this.update({ ending: true })
  }

  private dropEnding(): void {
    clearTimeout(this.endingTimer)
    this.endingTimer = undefined
  }

  /** It has just moved and the game goes on. */
  private commentOnMove(before: Game, thought: Thought): void {
    const stones = before.moves.length
    const remark = moveRemark(before, thought, this.called)
    if (movesToWin(thought, stones) > 0) this.called = true
    const worthSaying = remark.cue !== "chatter" || (!this.conversation.busy && this.jokes() < CHATTER_RATE)
    if (worthSaying) this.remark(remark, thought, stones)
    this.awaitYou()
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
      if (this.now.outcome.kind === "playing") this.commentOnMove(game, thought)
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
      this.remark({ cue: "hint" })
      this.awaitYou()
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
      this.awaitYou()
    } catch (error) {
      if (!(error instanceof Cancelled)) throw error
    }
  }

  private act(action: Action): void {
    this.sound.unlock()
    switch (action) {
      case "new":
        return this.start(this.now.settings)
      case "undo":
        return this.undo()
      case "hint":
        return void this.askHint()
      case "compare":
        return void this.compare()
      case "look":
        return this.update({ ending: false })
    }
  }

  private undo(): void {
    this.stop()
    this.dropEnding()
    const { game, tally, outcome: undone, mood } = this.now
    if (undone.kind === "won" && undone.by === "ai") this.lossesToThem--
    this.called = false
    this.undosInARow++
    this.show(undo(game), { ...NOTHING_THOUGHT, mood, tally: count(tally, undone, -1) })
    if (this.undosInARow >= UNDOS_TO_SLEEP) {
      this.losePatience("asleep")
      return
    }
    this.remark({ cue: "undo" })
    this.awaitYou()
  }

  private change(name: string, value: string | boolean): void {
    this.sound.unlock()
    const before = this.now.settings
    const settings = parseSettings(JSON.stringify({ ...before, [name]: value }))
    saveSettings(this.options.storageKey, settings)
    if (settings.level !== before.level) this.meet(settings)
    else if (settings.board !== before.board || settings.starter !== before.starter) this.start(settings)
    else this.update({ settings })
  }

  /** A new opponent takes the seat. The game on the board carries on. */
  private meet(settings: Settings): void {
    this.gamesMet = 0
    this.lossesToThem = 0
    this.called = false
    this.conversation.clear()
    if (this.now.outcome.kind !== "playing") return this.start(settings)
    this.update({ settings, mood: "calm" })
    this.greet()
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
