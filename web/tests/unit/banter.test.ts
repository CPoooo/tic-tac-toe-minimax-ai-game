import { describe, expect, it } from "vitest"
import { Banter, endingRemarks, moveRemark, movesToWin, winningSquares, type Remark } from "../../src/banter"
import { answer, seededRandom, WORKER_EFFORT, type Level, type Thought } from "../../src/engine/think"
import { newGame, outcome, play, type Game } from "../../src/game"
import { OPPONENTS, type Cue } from "../../src/opponents"
import { BOARDS, DEFAULTS, type BoardName } from "../../src/settings"
import { cannotLose, squareName } from "../../src/ui/words"

const LEVELS = Object.keys(OPPONENTS) as Level[]
const three = (starter: Game["starter"], ...moves: number[]): Game => moves.reduce(play, newGame(BOARDS["3x3"], starter))
/** Fits three lines of a bubble on the narrowest phone. */
const LONGEST_LINE = 90

const think = (game: Game, level: Level, seed: number): Thought =>
  answer({ kind: "move", ...game, level, options: { pruning: true, memory: true }, seed }, { ...WORKER_EFFORT, moveMs: 25 })

type Heard = { readonly remark: Remark; readonly thought: Thought; readonly stones: number }

/** Plays a game, with `you` choosing your squares, and collects everything the opponent could remark on. */
function listen(level: Level, board: BoardName, seed: number, you: (game: Game) => number): Heard[] {
  const heard: Heard[] = []
  let game = newGame(BOARDS[board], seed % 2 ? "ai" : "you")
  let called = false
  let thought: Thought | null = null
  let stones = 0
  for (let turn = 0; outcome(game).kind === "playing"; turn++) {
    const state = outcome(game)
    if (state.kind === "playing" && state.turn === "you") {
      game = play(game, you(game))
      continue
    }
    const before = game
    thought = think(game, level, seed * 100 + turn)
    stones = before.moves.length
    game = play(game, thought.cell)
    if (outcome(game).kind !== "playing") break
    heard.push({ remark: moveRemark(before, thought, called), thought, stones })
    if (movesToWin(thought, stones) > 0) called = true
  }
  const sure = cannotLose({ ...DEFAULTS, board, level })
  if (thought) for (const remark of endingRemarks(game, 1, sure)) heard.push({ remark, thought, stones })
  return heard
}

const empty = (game: Game) => Array.from({ length: game.rules.size ** 2 }, (_, cell) => cell).filter((cell) => !game.moves.includes(cell))
const careless = (seed: number) => {
  const random = seededRandom(seed)
  return (game: Game) => empty(game)[Math.floor(random() * empty(game).length)]
}
/** Takes wins, blocks threats, and is otherwise careless. */
const careful = (seed: number) => {
  const guess = careless(seed)
  return (game: Game) => winningSquares(game, "you")[0] ?? winningSquares(game, "ai")[0] ?? guess(game)
}

describe("noticing what happened", () => {
  it("finds the squares that would win", () => {
    expect(winningSquares(three("you", 0, 3, 1, 8), "you")).toEqual([2])
    expect(winningSquares(three("you", 0, 3, 1, 4), "ai")).toEqual([5])
    expect(winningSquares(three("you", 0, 4), "you")).toEqual([])
  })

  const thoughtOf = (cell: number): Thought => ({
    cell,
    slipped: false,
    positions: 10,
    last: { depth: 2, positions: 10, complete: false, scores: [{ cell, score: 5 }] },
  })

  it("knows a block from an ordinary move", () => {
    expect(moveRemark(three("you", 0, 8, 1), thoughtOf(2), false).cue).toBe("block")
    expect(moveRemark(three("you", 0, 8, 1), thoughtOf(5), false).cue).toBe("chatter")
    expect(moveRemark(three("ai", 0, 8, 1, 2), thoughtOf(6), false).cue).toBe("denied")
  })

  it("points at the win you walked past once the square is gone", () => {
    expect(moveRemark(three("you", 0, 8, 1, 7, 3), thoughtOf(2), false)).toEqual({ cue: "missedWin", square: 2 })
  })

  it("tells a square you left open from a fork you couldn't stop", () => {
    expect(endingRemarks(three("ai", 0, 3, 1, 8, 2), 1, false)).toEqual([{ cue: "missedBlock", square: 2 }, { cue: "win" }])
    // The AI on 0, 6 and 8 threatens both 3 and 7, and you can only stop one.
    expect(endingRemarks(three("ai", 0, 4, 8, 2, 6, 3, 7), 1, false)[0].cue).toBe("fork")
  })

  it("rubs it in now and then, once you keep losing", () => {
    const lost = three("ai", 0, 3, 1, 8, 2)
    expect([1, 2, 3, 4, 5].map((losses) => endingRemarks(lost, losses, false)[1].cue)).toEqual(["win", "win", "winAgain", "win", "winAgain"])
  })

  it("takes a draw worse on a board where it can't lose", () => {
    const draw = three("you", 0, 1, 2, 4, 3, 5, 7, 6, 8)
    expect(endingRemarks(draw, 0, false)).toEqual([{ cue: "draw" }])
    expect(endingRemarks(draw, 0, true)).toEqual([{ cue: "drawSure" }])
  })
})

describe("calling the win early", () => {
  it.each([
    ["hard", "3x3", 40],
    ["hard", "4x4", 40],
    ["hard", "5x5", 16],
    ["max", "3x3", 40],
    ["max", "4x4", 40],
    ["max", "5x5", 10],
  ] as const)("%s on %s is always right, and never late", (level, board, games) => {
    let calls = 0
    for (let seed = 0; seed < games; seed++) {
      const heard = listen(level, board, seed, seed % 3 ? careful(seed) : careless(seed))
      const first = heard.findIndex(({ remark }) => remark.cue === "winning")
      if (first < 0) continue
      calls++
      const promised = movesToWin(heard[first].thought, heard[first].stones)
      expect(promised).toBeGreaterThan(0)
      expect(heard.at(-1)!.remark.cue).toBe("win")
      // One remark for each AI move after the call, except that the winning move gets two.
      expect(heard.length - 2 - first).toBeLessThanOrEqual(promised)
    }
    expect(calls).toBeGreaterThan(0)
  })
})

describe("the lines", () => {
  const facts = (heard?: Heard) => ({ thought: heard?.thought ?? null, stones: heard?.stones ?? 0, losses: 3, where: squareName(8, 3) })

  it.each(LEVELS)("%s has words of its own for everything that happens to it", (level) => {
    const boards = Object.keys(BOARDS) as BoardName[]
    const games = level === "max" ? 12 : 60
    const cues = new Set<Cue>(["saga", "hint", "undo", "waiting", "wake", "loss", "winAgain"])
    for (let seed = 0; seed < games; seed++) {
      const you = seed % 3 ? careful(seed) : careless(seed)
      for (const { remark } of listen(level, boards[(seed >> 1) % 3], seed, you)) cues.add(remark.cue)
    }
    for (const cue of cues) expect(OPPONENTS[level].lines[cue], cue).toBeDefined()
  })

  it("all fit in the bubble once the numbers are in", () => {
    const deep = listen("max", "4x4", 1, careless(1)).find(({ remark }) => remark.cue === "winning")!
    for (const level of LEVELS) {
      const banter = new Banter(seededRandom(1))
      for (const [cue, lines] of Object.entries(OPPONENTS[level].lines) as [Cue, readonly unknown[]][]) {
        for (let i = 0; i < lines.length; i++) {
          for (const line of banter.say(level, cue, facts(deep))) {
            expect(line).not.toMatch(/[{}]/)
            expect(line.length, line).toBeLessThanOrEqual(LONGEST_LINE)
          }
        }
      }
    }
  })

  it("say it can't lose only where that is so", () => {
    const claim = /can't lose|best (you|anyone|there)|undefeated/i
    for (const level of LEVELS) {
      for (const [cue, lines] of Object.entries(OPPONENTS[level].lines)) {
        if (cue === "greetSure" || cue === "drawSure") continue
        for (const line of lines.flat()) if (!line.startsWith("Spike. Undefeated, if")) expect(line).not.toMatch(claim)
      }
    }
  })

  it("don't come round again until the whole set has been told", () => {
    const banter = new Banter(seededRandom(4))
    const set = OPPONENTS.easy.lines.chatter.length
    const said = Array.from({ length: set }, () => banter.say("easy", "chatter", facts())[0])
    expect(new Set(said).size).toBe(set)
  })

  it("tell the running joke in order", () => {
    const banter = new Banter(seededRandom(4))
    const told = OPPONENTS.max.lines.saga!.map(() => banter.say("max", "saga", facts())[0])
    expect(told).toEqual(OPPONENTS.max.lines.saga)
  })
})
