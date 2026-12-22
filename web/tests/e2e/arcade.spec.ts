/** The one-file build, opened the way a host page opens it. */
import { readFileSync } from "node:fs"
import { gzipSync } from "node:zlib"
import { expect, test, type Page } from "@playwright/test"
import { AI_TIMEOUT, cell, cells, choose, headline, marks, shoot, yourTurnOrOver } from "./helpers"

const FILE = readFileSync(new URL("../../dist-arcade/arcade.js", import.meta.url), "utf8")
const MAX_GZIPPED = 40 * 1024
const SMALLEST_TAP = 44

const SIZES = [
  { name: "smallest", width: 320, height: 480 },
  { name: "phone", width: 390, height: 700 },
  { name: "phone on its side", width: 844, height: 390 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "largest", width: 1200, height: 800 },
]

type Handle = { setPaused(paused: boolean): void; setSound(on: boolean): void; destroy(): void }
declare global {
  interface Window {
    game: Handle
  }
}

async function open(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size)
  await page.route("**/host", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><meta name="viewport" content="width=device-width"><style>*{margin:9px;color:red}html,body,#el{margin:0}#el{width:100vw;height:100vh}button{font-size:4px;padding:40px}</style><div id="el"></div>`,
    })
  )
  await page.route("**/arcade.js", (route) => route.fulfill({ contentType: "text/javascript", body: FILE }))
  await page.goto("/host")
  await mount(page)
}

const mount = (page: Page) =>
  page.evaluate(async () => {
    const url = "/arcade.js"
    const arcade = await import(url)
    window.game = arcade.mount(document.querySelector("#el"), {
      sound: false,
      reducedMotion: false,
      storagePrefix: "host:",
      seed: 1,
      exit: () => {},
    })
  })

test("is one small file that imports nothing", () => {
  expect(gzipSync(FILE).length).toBeLessThan(MAX_GZIPPED)
  expect(FILE).not.toMatch(/(^|[;}\s])import\s*[{*"']/)
})

for (const size of SIZES) {
  test(`fits ${size.name}, ${size.width} x ${size.height}`, async ({ page }) => {
    await open(page, size)
    for (const board of ["3×3", "7×7"]) {
      await choose(page, board)
      const fit = await page.evaluate(() => {
        const game = document.querySelector("#el")!.shadowRoot!.querySelector(".game")!
        const targets = [...game.querySelectorAll("button, label")].map((element) => element.getBoundingClientRect())
        return {
          sideways: game.scrollWidth - game.clientWidth,
          smallest: Math.min(...targets.flatMap(({ width, height }) => [width, height])),
          outside: targets.filter(({ left, right }) => left < 0 || right > innerWidth).length,
          clipped: [...game.querySelectorAll<HTMLElement>("button, label, label span, strong, small, b, dt, dd, h2, p, .status span")]
            .filter((element) => element.scrollWidth > element.clientWidth + 1 && getComputedStyle(element).display !== "inline")
            .map((element) => element.textContent!.trim()),
        }
      })
      expect(fit.clipped).toEqual([])
      expect(fit.sideways).toBeLessThanOrEqual(0)
      expect(fit.outside).toBe(0)
      expect(fit.smallest).toBeGreaterThanOrEqual(SMALLEST_TAP - 0.5)
      await shoot(page, `10-${size.width}x${size.height}-${board[0]}`)
    }
  })
}

for (const size of SIZES.filter(({ name }) => name !== "smallest")) {
  test(`shows the game without scrolling at ${size.width} x ${size.height}`, async ({ page }) => {
    await open(page, size)
    for (const board of ["3×3", "7×7"]) {
      await choose(page, board)
      const parts = await page.evaluate(() => {
        const layout = document.querySelector("#el")!.shadowRoot!.querySelector(".layout")!
        return Object.fromEntries(
          [...layout.children].map((part) => {
            const { left, top, right, bottom } = part.getBoundingClientRect()
            return [part.className, { left, top, right, bottom }]
          })
        )
      })
      for (const name of ["setup", "status", "tray", "actions"]) expect(parts[name].bottom, name).toBeLessThanOrEqual(size.height)
      const all = Object.entries(parts)
      for (const [name, a] of all) {
        const over = all.filter(([other, b]) => other !== name && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
        expect(over.map(([other]) => other), `overlapping ${name}`).toEqual([])
      }
    }
  })
}

test("follows its element when that changes size", async ({ page }) => {
  await open(page, { width: 1200, height: 800 })
  const columns = () =>
    page.evaluate(() => getComputedStyle(document.querySelector("#el")!.shadowRoot!.querySelector(".layout")!).gridTemplateColumns.split(" ").length)
  expect(await columns()).toBe(2)
  await page.evaluate(() => (document.querySelector<HTMLElement>("#el")!.style.width = "360px"))
  expect(await columns()).toBe(1)
})

test("pausing stops the thinking, and unpausing carries on", async ({ page }) => {
  await open(page, { width: 390, height: 700 })
  await cell(page, 4).click()
  await page.evaluate(() => window.game.setPaused(true))
  await page.waitForTimeout(1200)
  await expect(marks(page)).toHaveCount(1)
  await page.evaluate(() => window.game.setPaused(false))
  await expect(marks(page)).toHaveCount(2, { timeout: AI_TIMEOUT })
})

test("closing leaves nothing behind, and it opens again", async ({ page }) => {
  await open(page, { width: 390, height: 700 })
  await choose(page, "7×7")
  await choose(page, "Max")
  await cell(page, 24).click()
  await expect(headline(page)).toHaveText("Thinking…")
  await page.evaluate(() => window.game.destroy())
  expect(await page.evaluate(() => document.querySelector("#el")!.shadowRoot!.childNodes.length)).toBe(0)
  await expect.poll(() => page.workers().length).toBe(0)
  await mount(page)
  await expect(cells(page)).toHaveCount(49)
  await cell(page, 0).click()
  await yourTurnOrOver(page)
  await expect(marks(page)).toHaveCount(2)
})

test("works on a page that forbids workers", async ({ page }) => {
  await page.addInitScript(() => {
    window.Worker = class {
      constructor() {
        throw new Error("Blocked")
      }
    } as unknown as typeof Worker
  })
  await open(page, { width: 390, height: 700 })
  await cell(page, 4).click()
  await expect(marks(page)).toHaveCount(2, { timeout: AI_TIMEOUT })
})
