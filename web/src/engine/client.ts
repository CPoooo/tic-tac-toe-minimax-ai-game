/**
 * Asks the worker and hands back a promise. Cancelling ends the worker, which is the
 * only way to stop a search that is already running; the next question starts a new one.
 */
import { answer, MAIN_THREAD_EFFORT, type Answer, type Comparison, type Progress, type Request, type Thought } from "./think"
import type { FromWorker } from "./worker"

export class Cancelled extends Error {}

export class Engine {
  private worker: Worker | null = null
  /** Some pages forbid workers. Then the search runs here, with far less time. */
  private workersFail = false
  private rejectPending: ((reason: Error) => void) | null = null

  constructor(private readonly createWorker: () => Worker) {}

  ask<R extends Request>(request: R, report: (progress: Progress) => void = () => {}): Promise<Answer<R>> {
    this.cancel()
    return new Promise<Thought | Comparison>((resolve, reject) => {
      this.rejectPending = reject
      const settle = (result: Thought | Comparison) => {
        this.rejectPending = null
        resolve(result)
      }
      const answerHere = () => settle(answer<Request>(request, MAIN_THREAD_EFFORT, report))

      const worker = this.startWorker()
      if (!worker) return answerHere()
      worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
        if (data.kind === "progress") report(data.progress)
        else settle(data.answer)
      }
      worker.onerror = (event) => {
        event.preventDefault()
        this.workersFail = true
        this.stopWorker()
        answerHere()
      }
      worker.postMessage(request)
    }) as Promise<Answer<R>>
  }

  cancel(): void {
    if (!this.rejectPending) return
    this.rejectPending(new Cancelled())
    this.rejectPending = null
    this.stopWorker()
  }

  destroy(): void {
    this.cancel()
    this.stopWorker()
  }

  private startWorker(): Worker | null {
    if (this.workersFail) return null
    try {
      this.worker ??= this.createWorker()
    } catch {
      this.workersFail = true
    }
    return this.worker
  }

  private stopWorker(): void {
    this.worker?.terminate()
    this.worker = null
  }
}
