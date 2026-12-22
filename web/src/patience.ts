/** How long the opponent waits for you before it nods off. */

const DROWSY_MS = 12_000
const ASLEEP_MS = 26_000

export type Stage = "drowsy" | "asleep"

export class Patience {
  private timers: ReturnType<typeof setTimeout>[] = []

  constructor(private readonly onStage: (stage: Stage) => void) {}

  /** Starts the wait again from nothing. */
  restart(): void {
    this.stop()
    this.timers = [
      setTimeout(() => this.onStage("drowsy"), DROWSY_MS),
      setTimeout(() => this.onStage("asleep"), ASLEEP_MS),
    ]
  }

  stop(): void {
    this.timers.forEach(clearTimeout)
    this.timers = []
  }
}
