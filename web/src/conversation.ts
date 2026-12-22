/** The timing of the talk: a typing pause before each line, and room to read between them. */

export type Line = { readonly id: number; readonly text: string }
export type Chat = { readonly lines: readonly Line[]; readonly typing: boolean }

export const EMPTY_CHAT: Chat = { lines: [], typing: false }

const TYPING_MS = 550
const READING_MS = 900
/** Extra reading time for the line already on screen. */
const READING_MS_PER_LETTER = 22
/** Older lines fall off the top. */
const KEPT_LINES = 40

export class Conversation {
  private chat = EMPTY_CHAT
  private waiting: readonly string[] = []
  private timer: ReturnType<typeof setTimeout> | undefined
  private nextId = 1
  private paused = false

  constructor(private readonly onChange: (chat: Chat) => void) {}

  /** There is something it hasn't finished saying. */
  get busy(): boolean {
    return this.waiting.length > 0
  }

  /** Says these lines one after another. A line half typed is sent as it is, and the rest of the old ones dropped. */
  say(lines: readonly string[]): void {
    if (this.chat.typing) this.send(this.waiting[0])
    this.waiting = lines
    this.type()
  }

  /** Stops mid-sentence. */
  hush(): void {
    clearTimeout(this.timer)
    this.waiting = []
    if (this.chat.typing) this.set({ ...this.chat, typing: false })
  }

  clear(): void {
    this.hush()
    this.set(EMPTY_CHAT)
  }

  /** Pausing keeps what is left to say for later. */
  setPaused(paused: boolean): void {
    this.paused = paused
    clearTimeout(this.timer)
    if (!paused) this.type()
  }

  destroy(): void {
    this.paused = true
    clearTimeout(this.timer)
  }

  private type(): void {
    clearTimeout(this.timer)
    if (this.paused || this.waiting.length === 0) return
    this.set({ ...this.chat, typing: true })
    this.timer = setTimeout(() => this.finish(), TYPING_MS)
  }

  private finish(): void {
    const [text, ...rest] = this.waiting
    this.waiting = rest
    this.send(text)
    if (rest.length > 0) this.timer = setTimeout(() => this.type(), READING_MS + text.length * READING_MS_PER_LETTER)
  }

  private send(text: string): void {
    this.set({ lines: [...this.chat.lines, { id: this.nextId++, text }].slice(-KEPT_LINES), typing: false })
  }

  private set(chat: Chat): void {
    this.chat = chat
    this.onChange(chat)
  }
}
