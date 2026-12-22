/** The game on a page of its own: the smallest possible host. */
import { mount } from "../arcade"
import "./site.css"

const element = document.querySelector<HTMLElement>("#game")!
const soundButton = document.querySelector<HTMLButtonElement>("#sound")!

const game = mount(element, {
  sound: false,
  reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  storagePrefix: "tic-tac-toe:",
  exit: () => {},
})

soundButton.addEventListener("click", () => {
  const on = soundButton.getAttribute("aria-pressed") !== "true"
  soundButton.setAttribute("aria-pressed", String(on))
  soundButton.textContent = on ? "Sound on" : "Sound off"
  game.setSound(on)
})

document.addEventListener("visibilitychange", () => game.setPaused(document.hidden))
