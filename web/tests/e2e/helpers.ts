import { expect, test, type Locator, type Page } from "@playwright/test"

export const cells = (page: Page) => page.locator(".cell")
export const cell = (page: Page, index: number) => cells(page).nth(index)
export const headline = (page: Page) => page.locator('[data-part="headline"]')
export const detail = (page: Page) => page.locator('[data-part="detail"]')
export const portrait = (page: Page) => page.locator('[data-part="portrait"]')
export const ending = (page: Page) => page.locator('[data-part="ending"]')
export const lines = (page: Page) => page.locator(".chat [data-line]")
export const marks = (page: Page) => page.locator('.cell:is([data-side="you"], [data-side="ai"])')
export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })

/** The radio itself is invisible, so press what a person would press: its label. */
export async function choose(page: Page, name: string): Promise<void> {
  await page.locator("label", { has: page.getByRole("radio", { name, exact: true }) }).click()
}

export async function flip(page: Page, name: string): Promise<void> {
  await page.getByRole("switch", { name }).click()
}

/** Max may think for three seconds, more on a busy machine. */
export const AI_TIMEOUT = 15_000

export async function yourTurnOrOver(page: Page): Promise<string> {
  await expect(headline(page)).toHaveText(/Your move|You won|You lost|It's a draw/, { timeout: AI_TIMEOUT })
  return (await headline(page).textContent())!
}

/** Plays a whole game, choosing squares with `pick`, and returns how it ended. */
export async function playOut(page: Page, pick: (empty: Locator) => Promise<void>): Promise<string> {
  let state = await yourTurnOrOver(page)
  while (state === "Your move") {
    const before = await marks(page).count()
    await pick(page.locator('.cell[data-side=""]'))
    await expect.poll(() => marks(page).count(), { timeout: AI_TIMEOUT }).toBeGreaterThan(before)
    state = await yourTurnOrOver(page)
  }
  return state
}

/** The newest thing the opponent said, and whether all of it can be seen. */
export async function newestLine(page: Page): Promise<{ text: string; visible: boolean }> {
  return lines(page)
    .last()
    .evaluate((line) => {
      const chat = line.parentElement!.getBoundingClientRect()
      const box = line.getBoundingClientRect()
      return { text: line.textContent!, visible: box.top >= chat.top - 1 && box.bottom <= chat.bottom + 1 }
    })
}

/** The moods whose features can actually be seen on a face. It should always be exactly one. */
export async function moodsShowing(face: Locator, asIf?: string): Promise<string[]> {
  // One step, so the game can't redraw between setting a mood to try and looking at it.
  return face.evaluate((element: HTMLElement, mood) => {
    if (mood) {
      element.dataset.mood = mood
      element.closest<HTMLElement>(".ending")?.removeAttribute("hidden")
    }
    return [...element.querySelectorAll("svg.face > g[class]")]
      .filter((group) => {
        const { width, height } = group.getBoundingClientRect()
        return width > 0 && height > 0
      })
      .map((group) => group.getAttribute("class")!)
  }, asIf)
}

/** True when the status line has been cut short. */
export async function statusCut(page: Page): Promise<boolean> {
  return page.locator(".status").evaluate((status) => status.scrollWidth > status.clientWidth + 1)
}

export async function shoot(page: Page, name: string): Promise<void> {
  const { project } = test.info()
  await page.screenshot({ path: `test-results/shots/${project.name}-${name}.png`, animations: "disabled" })
}
