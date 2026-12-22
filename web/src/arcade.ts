/** The game's front door. A host page gives it an element and gets back three controls. */
import ThinkWorker from "./engine/worker?worker&inline"
import { App } from "./ui/app"
import styles from "./ui/styles.css?inline"

/** Goes up when a host would have to change its own code. */
export const contract = 1

export const meta = {
  id: "tic-tac-toe",
  title: "Tic-tac-toe",
  controls: "Tap a square, or use the arrow keys and Enter",
} as const

export type ArcadeHost = {
  /** Whether sound is on when the game opens. */
  sound: boolean
  /** Leave out motion that isn't needed. */
  reducedMotion: boolean
  /** Goes in front of every localStorage key. */
  storagePrefix: string
  /** Makes every random choice repeatable, for tests. */
  seed?: number
  /** For games with their own way out. This one leaves closing to the host. */
  exit(): void
}

export type ArcadeHandle = {
  /** Stops thinking, motion and sound. Unpausing carries on from the same move. */
  setPaused(paused: boolean): void
  setSound(on: boolean): void
  /** Removes everything the game added. The element can be mounted again afterwards. */
  destroy(): void
}

export function mount(el: HTMLElement, host: ArcadeHost): ArcadeHandle {
  // A shadow root can't be removed, so a second mount reuses the first one's.
  const root = el.shadowRoot ?? el.attachShadow({ mode: "open" })
  const style = document.createElement("style")
  style.textContent = styles
  root.replaceChildren(style)
  const app = new App({
    root,
    createWorker: () => new ThinkWorker(),
    storageKey: `${host.storagePrefix}settings`,
    sound: host.sound,
    reducedMotion: host.reducedMotion,
    seed: host.seed ?? Date.now(),
  })
  return {
    setPaused: (paused) => app.setPaused(paused),
    setSound: (on) => app.setSound(on),
    destroy() {
      app.destroy()
      root.replaceChildren()
    },
  }
}
