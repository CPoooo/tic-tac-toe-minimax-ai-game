/** Draws a snapshot of the game, and reports what the player does. Holds no game state. */
import type { Mood } from "../banter"
import type { Chat } from "../conversation"
import { isDecided, Position } from "../engine/position"
import type { Comparison, Progress, Thought } from "../engine/think"
import { sideOf, type Game, type Outcome, type Side } from "../game"
import { OPPONENTS } from "../opponents"
import type { Settings } from "../settings"
import { face } from "./faces"
import { MARKS, TEMPLATE } from "./template"
import { aboutComparison, aboutOpponent, contenderName, endingTitle, shortScore, squareName, status } from "./words"

export type Tally = { readonly wins: number; readonly draws: number; readonly losses: number }

export type Snapshot = {
  readonly settings: Settings
  readonly game: Game
  readonly outcome: Outcome
  readonly tally: Tally
  /** The AI's last thought, and the marks that were on the board when it had it. */
  readonly thought: Thought | null
  readonly thoughtStones: number
  readonly progress: Progress | null
  readonly hint: Thought | null
  readonly hinting: boolean
  readonly comparison: Comparison | null
  readonly comparing: boolean
  readonly chat: Chat
  readonly mood: Mood
  /** The big ending is over the board. */
  readonly ending: boolean
}

export type Action = "new" | "undo" | "hint" | "compare" | "look"

export type Handlers = {
  play(cell: number): void
  act(action: Action): void
  change(name: string, value: string | boolean): void
}

/** An estimate this large fills most of a square's tint. */
const STRONG_ESTIMATE = 60
const ESTIMATE_TINT = 0.6
const SPOKEN_MARKS = ["X", "O"] as const
const ARROWS: Readonly<Record<string, readonly [row: number, col: number]>> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
}

export class View {
  private readonly game: HTMLElement
  private readonly board: HTMLElement
  private cells: HTMLButtonElement[] = []

  constructor(
    private readonly root: ShadowRoot,
    private readonly handlers: Handlers
  ) {
    const template = document.createElement("template")
    template.innerHTML = TEMPLATE
    root.append(template.content)
    this.game = this.find(".game")
    this.board = this.find(".board")
    this.game.addEventListener("click", this.onClick)
    this.game.addEventListener("change", this.onChange)
    this.board.addEventListener("keydown", this.onKey)
  }

  setPaused(paused: boolean): void {
    this.game.classList.toggle("paused", paused)
  }

  setReducedMotion(reduced: boolean): void {
    this.game.classList.toggle("still", reduced)
  }

  render(now: Snapshot): void {
    const { settings, game, outcome, tally } = now
    const words = status(now)
    this.setText("headline", words.headline)
    this.setText("detail", words.detail)
    this.setText("wins", String(tally.wins))
    this.setText("draws", String(tally.draws))
    this.setText("losses", String(tally.losses))
    this.setText("about", aboutOpponent(settings))
    this.renderSettings(settings)
    this.renderOpponent(now)
    this.renderBoard(now)
    this.renderStrike(game, outcome)
    this.renderComparison(now)

    const yourTurn = outcome.kind === "playing" && outcome.turn === "you"
    this.enable("undo", game.moves.some((_, index) => sideOf(game, (index % 2) as 0 | 1) === "you"))
    this.enable("hint", yourTurn && !now.hinting)
    this.enable("compare", !now.comparing && !(outcome.kind === "playing" && outcome.turn === "ai"))
    this.game.dataset.state = outcome.kind === "won" ? `${outcome.by}-won` : outcome.kind
    this.game.dataset.turn = outcome.kind === "playing" ? outcome.turn : ""
  }

  private renderSettings(settings: Settings): void {
    for (const input of this.root.querySelectorAll<HTMLInputElement>("input")) {
      const value = settings[input.name as keyof Settings]
      input.checked = input.type === "radio" ? value === input.value : value === true
    }
    this.part("legend").hidden = !settings.scores
  }

  private renderOpponent({ settings, outcome, chat, mood, ending }: Snapshot): void {
    const { level } = settings
    if (this.game.dataset.level !== level) {
      this.game.dataset.level = level
      this.part("portrait").innerHTML = face(level)
      this.part("pose").innerHTML = face(level)
      this.setText("name", OPPONENTS[level].name)
    }
    this.part("portrait").dataset.mood = mood
    this.part("ending").hidden = !ending
    if (ending) {
      this.setText("ending-title", endingTitle(settings, outcome))
      this.part("pose").dataset.mood = outcome.kind === "won" && outcome.by === "ai" ? "pleased" : mood
    }
    this.renderChat(chat)
  }

  private renderChat({ lines, typing }: Chat): void {
    const log = this.part("chat")
    const dots = this.find(".typing")
    const kept = new Set(lines.map(({ id }) => String(id)))
    const shown = new Set<string>()
    for (const bubble of log.querySelectorAll<HTMLElement>("[data-line]")) {
      if (kept.has(bubble.dataset.line!)) shown.add(bubble.dataset.line!)
      else bubble.remove()
    }
    const added = lines.filter(({ id }) => !shown.has(String(id)))
    for (const { id, text } of added) {
      const bubble = document.createElement("p")
      bubble.dataset.line = String(id)
      bubble.textContent = text
      dots.before(bubble)
    }
    if (added.length > 0 || dots.classList.contains("shown") !== typing) {
      dots.classList.toggle("shown", typing)
      log.scrollTop = log.scrollHeight
    }
  }

  private renderBoard({ settings, game, outcome, thought, thoughtStones, hint }: Snapshot): void {
    const { rules, moves } = game
    if (this.cells.length !== rules.size ** 2) this.buildCells(rules.size)
    const position = new Position(rules, moves)
    const line = outcome.kind === "won" ? outcome.line : []
    const scores = new Map(settings.scores && thought ? thought.last.scores.map(({ cell, score }) => [cell, score]) : [])
    const yourTurn = outcome.kind === "playing" && outcome.turn === "you"

    this.cells.forEach((button, cell) => {
      const mark = position.cells[cell]
      const side: Side | "" = mark === 0 || mark === 1 ? sideOf(game, mark) : ""
      const drawn = side && `${side}-${mark}`
      if (button.dataset.drawn !== drawn) {
        button.dataset.drawn = drawn
        button.dataset.side = side
        button.innerHTML = side ? MARKS[mark === 0 ? "x" : "o"] : ""
      }
      const score = side ? undefined : scores.get(cell)
      const shown = score === undefined || !thought ? "" : shortScore(score, thoughtStones, thought.last.complete)
      if (!side) button.textContent = shown
      button.style.setProperty("--tint", String(tint(score)))
      button.dataset.suits = score === undefined || score === 0 ? "" : score > 0 ? "ai" : "you"
      button.classList.toggle("last", cell === moves.at(-1))
      button.classList.toggle("winning", line.includes(cell))
      button.classList.toggle("hinted", hint?.cell === cell)
      button.setAttribute("aria-disabled", String(!yourTurn || side !== ""))
      button.setAttribute("aria-label", cellLabel(cell, rules.size, side && SPOKEN_MARKS[mark], shown))
    })
  }

  private buildCells(size: number): void {
    this.game.style.setProperty("--size", String(size))
    this.cells = Array.from({ length: size * size }, (_, cell) => {
      const button = document.createElement("button")
      button.type = "button"
      button.className = "cell"
      button.dataset.cell = String(cell)
      // One stop for the Tab key; the arrow keys move within the board.
      button.tabIndex = cell === 0 ? 0 : -1
      return button
    })
    this.board.replaceChildren(...this.cells)
  }

  private renderStrike({ rules }: Game, outcome: Outcome): void {
    const strike = this.find<SVGElement>(".strike")
    strike.classList.toggle("shown", outcome.kind === "won")
    if (outcome.kind !== "won") return
    strike.setAttribute("viewBox", `0 0 ${rules.size} ${rules.size}`)
    const centre = (cell: number) => [(cell % rules.size) + 0.5, Math.floor(cell / rules.size) + 0.5]
    const [x1, y1] = centre(outcome.line[0])
    const [x2, y2] = centre(outcome.line[outcome.line.length - 1])
    const stroke = strike.querySelector("line")!
    Object.entries({ x1, y1, x2, y2 }).forEach(([name, value]) => stroke.setAttribute(name, String(value)))
  }

  private renderComparison({ comparison, comparing }: Snapshot): void {
    this.setText("verdict", comparing ? "Searching four ways…" : comparison ? aboutComparison(comparison) : "")
    const most = Math.max(...(comparison?.contenders ?? []).map(({ positions }) => positions))
    this.part("contenders").replaceChildren(
      ...(comparison?.contenders ?? []).map(({ options, positions }) => {
        const row = document.createElement("li")
        const name = document.createElement("span")
        const amount = document.createElement("b")
        const bar = document.createElement("i")
        name.textContent = contenderName(options)
        amount.textContent = positions.toLocaleString("en-US")
        bar.style.setProperty("--share", String(positions / most))
        row.append(name, amount, bar)
        return row
      })
    )
  }

  private readonly onClick = (event: Event): void => {
    const button = (event.target as Element).closest("button")
    if (!button || button.getAttribute("aria-disabled") === "true") return
    if (button.dataset.cell !== undefined) this.handlers.play(Number(button.dataset.cell))
    else if (button.dataset.action) this.handlers.act(button.dataset.action as Action)
  }

  private readonly onChange = (event: Event): void => {
    const input = event.target as HTMLInputElement
    this.handlers.change(input.name, input.type === "radio" ? input.value : input.checked)
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    const step = ARROWS[event.key]
    const from = this.cells.indexOf(event.target as HTMLButtonElement)
    if (!step || from < 0) return
    event.preventDefault()
    const size = Math.sqrt(this.cells.length)
    const row = Math.floor(from / size) + step[0]
    const col = (from % size) + step[1]
    if (row < 0 || row >= size || col < 0 || col >= size) return
    this.cells[from].tabIndex = -1
    const next = this.cells[row * size + col]
    next.tabIndex = 0
    next.focus()
  }

  private enable(action: Action, enabled: boolean): void {
    this.find(`[data-action="${action}"]`).setAttribute("aria-disabled", String(!enabled))
  }

  private setText(part: string, text: string): void {
    const element = this.part(part)
    // Writing the same words again would make a screen reader repeat them.
    if (element.textContent !== text) element.textContent = text
  }

  private part(name: string): HTMLElement {
    return this.find(`[data-part="${name}"]`)
  }

  private find<E extends Element = HTMLElement>(selector: string): E {
    const element = this.root.querySelector<E>(selector)
    if (!element) throw new Error(`Missing from the template: ${selector}`)
    return element
  }
}

/** How strongly to colour a square: full for a certain result, softer for an estimate. */
function tint(score: number | undefined): number {
  if (score === undefined) return 0
  if (isDecided(score)) return 1
  return ESTIMATE_TINT * Math.min(1, Math.abs(score) / STRONG_ESTIMATE)
}

function cellLabel(cell: number, size: number, mark: string, score: string): string {
  const where = squareName(cell, size)
  const what = mark || "empty"
  return `${where[0].toUpperCase()}${where.slice(1)}, ${what}${score && `, AI score ${score}`}`
}
