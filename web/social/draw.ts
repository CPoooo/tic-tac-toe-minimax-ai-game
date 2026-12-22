/**
 * Draws public/social.png, the picture people see when somebody shares the link.
 * It uses the game's own faces and the page's own scenery, so run `npm run social`
 * after changing either.
 */
import { readFileSync } from "node:fs"
import { chromium } from "@playwright/test"
import { face } from "../src/ui/faces.ts"

const read = (path: string) => readFileSync(new URL(path, import.meta.url))

const scene = read("../index.html").toString().match(/<svg class="scene"[\s\S]*?<\/svg>/)![0]
const font = read("../node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2").toString("base64")

/** Your move, and it is too late: Max has just blocked you and made two ways to win. */
const BOARD = ["o", "x", "", "", "o", "", "o", "x", "x"]

const MARKS: Readonly<Record<string, string>> = {
  x: `<path d="M28 33 72 77M72 33 28 77" stroke="#cf5210"/><path d="M28 27 72 71M72 27 28 71" stroke="#ff7d33"/>`,
  o: `<circle cx="50" cy="55" r="25" stroke="#1c5cb8"/><circle cx="50" cy="49" r="25" stroke="#3b8bf5"/>`,
}

const cell = (mark: string) =>
  `<div class="cell"><svg viewBox="0 0 100 100" fill="none" stroke-width="17" stroke-linecap="round">${MARKS[mark] ?? ""}</svg></div>`

const OPPONENTS = [
  { level: "easy", mood: "calm" },
  { level: "medium", mood: "calm" },
  { level: "hard", mood: "calm" },
  { level: "max", mood: "pleased" },
] as const

const card = `<!doctype html>
<style>
  @font-face { font-family: Nunito; src: url(data:font/woff2;base64,${font}); font-weight: 200 1000; }
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; overflow: hidden; font-family: Nunito; color: #17294a; }
  .scene { position: fixed; inset: 0; width: 100%; height: 100%; z-index: -1; }
  main { display: grid; grid-template-columns: 1fr 470px; align-items: center; gap: 56px; height: 100%; padding: 0 76px; }
  h1 { font-size: 92px; font-weight: 900; line-height: 1; letter-spacing: -2px; }
  p { margin-top: 22px; font-size: 38px; font-weight: 750; line-height: 1.25; }
  .faces { display: flex; gap: 14px; margin-top: 42px; }
  .faces div { width: 122px; padding: 10px; border-radius: 28px; background: #fff; box-shadow: 0 7px 0 #17294a24; }
  .face { display: block; }
  .face > g[class] { display: none; }
  .face > g.show { display: inline; }
  .board { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; padding: 22px; border-radius: 48px; background: #fff; box-shadow: 0 12px 0 #17294a24; }
  .cell { aspect-ratio: 1; border-radius: 26px; background: #e3edfb; }
  .cell svg { display: block; }
</style>
${scene}
<main>
  <section>
    <h1>Tic-tac-toe</h1>
    <p>Beat Max if you can.<br>On 3×3, you can’t.</p>
    <div class="faces">${OPPONENTS.map(({ level, mood }) => `<div>${face(level).replace(`<g class="${mood}">`, `<g class="${mood} show">`)}</div>`).join("")}</div>
  </section>
  <div class="board">${BOARD.map(cell).join("")}</div>
</main>`

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH, args: ["--no-sandbox"] })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.setContent(card)
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: new URL("../public/social.png", import.meta.url).pathname })
await browser.close()
