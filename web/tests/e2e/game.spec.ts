import { expect, test } from "@playwright/test"
import { AI_TIMEOUT, button, cell, cells, choose, detail, flip, headline, marks, playOut, shoot, yourTurnOrOver } from "./helpers"

const BOARDS = ["3×3", "4×4", "5×5", "7×7"]
const LEVELS = ["Easy", "Medium", "Hard", "Max"]

test.beforeEach(async ({ page }) => {
  page.on("console", (m) => m.text().startsWith("PROBE") && console.log(m.text()))
  await page.goto("/")
})

test("a whole game by touch or mouse", async ({ page, hasTouch }) => {
  await shoot(page, "01-open")
  await choose(page, "Max")
  const end = await playOut(page, (empty) => (hasTouch ? empty.first().tap() : empty.first().click()))
  expect(["The AI wins", "It's a draw"]).toContain(end)
  await shoot(page, "02-over")
  await button(page, "New game").click()
  await expect(marks(page)).toHaveCount(0)
})

test("a whole game with only the keyboard", async ({ page, isMobile }) => {
  test.skip(isMobile, "Phones have no keyboard to test")
  await cell(page, 0).focus()
  await page.keyboard.press("ArrowRight")
  await expect(cell(page, 1)).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await expect(cell(page, 4)).toBeFocused()
  await page.keyboard.press("Enter")
  await yourTurnOrOver(page)
  await expect(cell(page, 4)).toHaveAccessibleName("Row 2, column 2, X")
  await playOut(page, async (empty) => {
    await empty.first().focus()
    await page.keyboard.press("Enter")
  })
})

for (const board of BOARDS) {
  for (const level of LEVELS) {
    test(`${board} on ${level} plays to the end`, async ({ page }) => {
      test.setTimeout(240_000)
      await choose(page, board)
      await choose(page, level)
      await flip(page, "Show scores")
      const size = Number(board[0])
      await expect(cells(page)).toHaveCount(size ** 2)
      let shot = false
      const end = await playOut(page, async (empty) => {
        // Answer near the middle of what's left, so games run long enough to mean something.
        await empty.nth(Math.floor((await empty.count()) / 2)).click()
        if (shot) return
        shot = true
        await yourTurnOrOver(page)
        await shoot(page, `03-${size}-${level.toLowerCase()}-thinking-shown`)
      })
      if (board === "3×3" && ["Hard", "Max"].includes(level)) expect(end).not.toBe("You win!")
      await shoot(page, `04-${size}-${level.toLowerCase()}-over`)
    })
  }
}

test("the page keeps responding while Max thinks about 7×7", async ({ page }) => {
  await choose(page, "7×7")
  await choose(page, "Max")
  await cell(page, 24).click()
  await expect(headline(page)).toHaveText("Thinking…")
  // Ask the page to do something every few milliseconds and note the longest it kept us waiting.
  // Counting drawn frames instead would measure the test machine's graphics, not the game.
  const longestWait = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const end = performance.now() + 1000
        let last = performance.now()
        let longest = 0
        let frames = 0
        const f = () => { frames++; if (performance.now() < end) requestAnimationFrame(f) }
        requestAnimationFrame(f)
        const tick = () => {
          const now = performance.now()
          longest = Math.max(longest, now - last)
          last = now
          if (now < end) setTimeout(tick, 5)
          else { console.log(`PROBE longest ${longest.toFixed(0)} frames ${frames}`); resolve(longest) }
        }
        tick()
      })
  )
  // Searching on the page itself would hold it for up to three seconds.
  expect(longestWait).toBeLessThan(500)
  await expect(headline(page)).toHaveText("Thinking…")
  await expect(detail(page)).toContainText("ahead")
  await shoot(page, "05-thinking")
  await button(page, "Undo").click()
  await expect(marks(page)).toHaveCount(0)
  await expect(headline(page)).toHaveText("Your move")
})

test("hint marks one square", async ({ page }) => {
  await cell(page, 0).click()
  await yourTurnOrOver(page)
  await button(page, "Hint").click()
  await expect(page.locator(".hinted")).toHaveCount(1, { timeout: AI_TIMEOUT })
  await expect(headline(page)).toHaveText(/^Try row \d, column \d$/)
  await shoot(page, "06-hint")
})

test("comparing four ways on an empty 3×3 board", async ({ page }) => {
  await button(page, "Compare all four ways").click()
  await expect(page.locator(".compare li")).toHaveCount(4, { timeout: AI_TIMEOUT })
  await expect(page.locator(".compare li").first()).toContainText("549,945")
  await expect(page.locator('[data-part="verdict"]')).toContainText("the same score")
  await page.locator('[data-part="verdict"]').scrollIntoViewIfNeeded()
  await shoot(page, "07-compare")
})

test("settings survive a reload", async ({ page }) => {
  await choose(page, "5×5")
  await choose(page, "Hard")
  await choose(page, "AI starts")
  await flip(page, "Remember positions")
  await page.reload()
  for (const name of ["5×5", "Hard", "AI starts"]) await expect(page.getByRole("radio", { name, exact: true })).toBeChecked()
  await expect(page.getByRole("switch", { name: "Remember positions" })).not.toBeChecked()
  await expect(marks(page)).toHaveCount(1, { timeout: AI_TIMEOUT })
})

test("sound turns on without errors", async ({ page }) => {
  const errors: Error[] = []
  page.on("pageerror", (error) => errors.push(error))
  await button(page, "Sound off").click()
  await expect(button(page, "Sound on")).toBeVisible()
  await cell(page, 4).click()
  await yourTurnOrOver(page)
  expect(errors).toEqual([])
})
