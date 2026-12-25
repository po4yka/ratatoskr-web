import type { DigestMessage } from "./digest-pieces"

/** The file was moved or changed after it was chosen. */
export class UnreadableFile extends Error {}

/**
 * The lowercase hex SHA-256 of a file of any size. WebCrypto needs the whole
 * file in memory, so a worker reads it in pieces and the page stays usable.
 */
export async function digestFile(
  file: File,
  {
    signal,
    onRead,
  }: { readonly signal: AbortSignal; readonly onRead: (bytes: number) => void }
): Promise<string> {
  signal.throwIfAborted()
  const worker = new Worker(
    new URL("./file-digest.worker.ts", import.meta.url),
    {
      type: "module",
    }
  )
  try {
    return await new Promise<string>((resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), {
        once: true,
      })
      worker.onerror = () => reject(new Error("The worker does not run."))
      worker.onmessage = ({ data }: MessageEvent<DigestMessage>) => {
        if ("read" in data) onRead(data.read)
        else if ("sha256" in data) resolve(data.sha256)
        else reject(new UnreadableFile("The file could not be read."))
      }
      worker.postMessage(file)
    })
  } finally {
    worker.terminate()
  }
}
