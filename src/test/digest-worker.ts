import { vi } from "vitest"
import { digestPieces, type DigestMessage } from "@/lib/digest-pieces"

type Listener = (event: { data: DigestMessage }) => void

/**
 * jsdom has no worker. This one does the same work on the same thread, and the
 * browser tests use the real one.
 */
export class InlineWorker {
  onmessage: Listener | null = null
  onerror: (() => void) | null = null
  private isAlive = true

  postMessage(file: File) {
    void digestPieces(file, (data) => {
      if (this.isAlive) this.onmessage?.({ data })
    })
  }

  terminate() {
    this.isAlive = false
  }
}

export const stubWorker = () => vi.stubGlobal("Worker", InlineWorker)
