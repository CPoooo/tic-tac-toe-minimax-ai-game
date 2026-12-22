/** The search, off the main thread. One request at a time; see client.ts for the other end. */
import { answer, WORKER_EFFORT, type Comparison, type Progress, type Request, type Thought } from "./think"

export type FromWorker =
  | { readonly kind: "progress"; readonly progress: Progress }
  | { readonly kind: "answer"; readonly answer: Thought | Comparison }

type WorkerScope = {
  onmessage: ((event: MessageEvent<Request>) => void) | null
  postMessage(message: FromWorker): void
}
const scope = self as unknown as WorkerScope

scope.onmessage = ({ data }) => {
  const result = answer(data, WORKER_EFFORT, (progress) => scope.postMessage({ kind: "progress", progress }))
  scope.postMessage({ kind: "answer", answer: result })
}
