/** The page's fixed parts. Everything that changes is filled in by view.ts. */
import { LEVELS, type Level } from "../engine/think"
import { BOARDS, type BoardName } from "../settings"
import type { Side } from "../game"
import { LEVEL_NAMES } from "./words"

const segments = (name: string, label: string, choices: readonly (readonly [value: string, text: string])[]) => `
  <fieldset class="segments">
    <legend class="spoken">${label}</legend>
    ${choices.map(([value, text]) => `<label><input type="radio" name="${name}" value="${value}"><span>${text}</span></label>`).join("")}
  </fieldset>`

const toggle = (name: string, title: string, about: string) => `
  <label class="toggle">
    <span><b>${title}</b><small>${about}</small></span>
    <input type="checkbox" role="switch" name="${name}">
  </label>`

const action = (name: string, text: string, icon: string) => `
  <button type="button" class="action" data-action="${name}">
    <svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>${text}
  </button>`

const boards = Object.keys(BOARDS) as BoardName[]
const levels = Object.keys(LEVELS) as Level[]
const starters: readonly (readonly [Side, string])[] = [
  ["you", "You start"],
  ["ai", "AI starts"],
]

/** An X in a 100 x 100 box, or a ring. Three layers: thickness, face, shine. */
export const MARKS = {
  x: `<svg viewBox="0 0 100 100" aria-hidden="true"><path class="edge" d="M26 31 74 79M74 31 26 79"/><path class="face" d="M26 25 74 73M74 25 26 73"/><path class="shine" d="M25 21 35 31M74 21 64 31"/></svg>`,
  o: `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="edge" cx="50" cy="55" r="27"/><circle class="face" cx="50" cy="49" r="27"/><path class="shine" d="M27 40A25 25 0 0 1 44 24"/></svg>`,
} as const

export const TEMPLATE = `
<div class="game">
<div class="layout">
  <div class="setup">
    ${segments("board", "Board", boards.map((board) => [board, board.replace("x", "×")] as const))}
    ${segments("level", "Level", levels.map((level) => [level, LEVEL_NAMES[level]] as const))}
  </div>

  <div class="status" role="status">
    <strong data-part="headline"></strong>
    <span data-part="detail"></span>
  </div>

  <div class="tray">
    <div class="board" role="group" aria-label="Board"></div>
    <svg class="strike" aria-hidden="true"><line pathLength="1"/></svg>
  </div>

  <div class="actions">
    ${action("new", "New game", `<path d="M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5"/>`)}
    ${action("undo", "Undo", `<path d="M8 5 4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11H9"/>`)}
    ${action("hint", "Hint", `<path d="M9.5 21h5M9 17.5c0-2-3-3.4-3-7a6 6 0 0 1 12 0c0 3.6-3 5-3 7z"/>`)}
  </div>

  <div class="more">
    ${segments("starter", "Who starts", starters)}
    <dl class="tally">
      <div class="you"><dt>You</dt><dd data-part="wins"></dd></div>
      <div><dt>Draws</dt><dd data-part="draws"></dd></div>
      <div class="ai"><dt>AI</dt><dd data-part="losses"></dd></div>
    </dl>
  </div>

  <section class="mind" aria-labelledby="mind-title">
    <h2 id="mind-title">How it thinks</h2>
    ${toggle("scores", "Show scores", "What the AI thought of each square on its last move")}
    <p class="legend" data-part="legend">
      <span class="good-ai">Blue</span> squares suited the AI. <span class="good-you">Orange</span> suited you.
      W2 means it wins in 2 moves, L1 means you win in 1, and = is a certain draw. Other numbers are estimates.
    </p>
    ${toggle("pruning", "Skip hopeless moves", "Alpha-beta pruning")}
    ${toggle("memory", "Remember positions", "Transposition table")}
    <div class="compare">
      <p>Both switches save work without changing the answer. See for yourself on this game.</p>
      <button type="button" class="action wide" data-action="compare">Compare all four ways</button>
      <ol data-part="contenders"></ol>
      <p data-part="verdict" role="status"></p>
    </div>
  </section>
</div>
</div>`
