/** Short synthesised sounds. Nothing is created until sound is on and the player has tapped. */
type Note = { readonly hz: number; readonly at: number; readonly length: number }

const CUES = {
  you: [{ hz: 520, at: 0, length: 0.09 }],
  ai: [{ hz: 350, at: 0, length: 0.11 }],
  win: [
    { hz: 523, at: 0, length: 0.14 },
    { hz: 659, at: 0.1, length: 0.14 },
    { hz: 784, at: 0.2, length: 0.3 },
  ],
  lose: [
    { hz: 330, at: 0, length: 0.18 },
    { hz: 247, at: 0.15, length: 0.32 },
  ],
  draw: [
    { hz: 392, at: 0, length: 0.14 },
    { hz: 392, at: 0.16, length: 0.2 },
  ],
} as const satisfies Record<string, readonly Note[]>
export type Cue = keyof typeof CUES

const VOLUME = 0.16
const SILENT = 0.0001

export class Sound {
  private context: AudioContext | null = null
  private tapped = false

  constructor(private on: boolean) {}

  setOn(on: boolean): void {
    this.on = on
  }

  /** Browsers only allow sound that follows a tap or a key press. */
  unlock(): void {
    this.tapped = true
  }

  setPaused(paused: boolean): void {
    if (paused) void this.context?.suspend()
    else void this.context?.resume()
  }

  play(cue: Cue): void {
    if (!this.on || !this.tapped) return
    this.context ??= new AudioContext()
    const { context } = this
    for (const { hz, at, length } of CUES[cue]) {
      const start = context.currentTime + at
      const tone = context.createOscillator()
      const volume = context.createGain()
      tone.type = "triangle"
      tone.frequency.setValueAtTime(hz, start)
      volume.gain.setValueAtTime(VOLUME, start)
      volume.gain.exponentialRampToValueAtTime(SILENT, start + length)
      tone.connect(volume).connect(context.destination)
      tone.start(start)
      tone.stop(start + length)
    }
  }

  destroy(): void {
    void this.context?.close()
    this.context = null
  }
}
