/** The page around the game: what it calls itself, what a shared link shows, and which file it plays. */
import { readFileSync } from "node:fs"
import { expect, test } from "@playwright/test"
import { cells } from "./helpers"

const LIVE = "https://cpoooo.github.io/tic-tac-toe-minimax-ai-game/"

test("plays the same file a host page takes", async ({ page }) => {
  const played = page.waitForResponse("**/arcade.js")
  await page.goto("/")
  const file = readFileSync(new URL("../../dist-arcade/arcade.js", import.meta.url), "utf8")
  expect(await (await played).text()).toBe(file)
  await expect(cells(page)).toHaveCount(9)
})

test("a shared link has a title, words and a picture", async ({ page, request }) => {
  await page.goto("/")
  await expect(page).toHaveTitle("Tic-tac-toe against a minimax AI")
  const shared = (name: string) => page.locator(`meta[property="og:${name}"]`).getAttribute("content")
  for (const name of ["title", "description", "image:alt"]) expect(await shared(name), name).toBeTruthy()
  expect(await shared("url")).toBe(LIVE)

  const address = (await shared("image"))!
  expect(address.startsWith(LIVE)).toBe(true)
  const picture = await (await request.get(`/${address.slice(LIVE.length)}`)).body()
  // A PNG keeps its width and height at bytes 16 and 20.
  const [width, height] = [picture.readUInt32BE(16), picture.readUInt32BE(20)]
  expect({ width, height }).toEqual({ width: 1200, height: 630 })
  expect([await shared("image:width"), await shared("image:height")]).toEqual([String(width), String(height)])
})
