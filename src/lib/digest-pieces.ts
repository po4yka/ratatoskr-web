import { sha256 } from "@noble/hashes/sha2.js"

/** A larger piece is hardly faster, and it is all the memory that a file takes. */
const PIECE_BYTES = 4 * 1024 * 1024

export type DigestMessage =
  | { readonly read: number }
  | { readonly sha256: string }
  | { readonly unreadable: true }

/** Reads the file piece by piece, and posts how far it is and then the digest. */
export async function digestPieces(
  file: File,
  post: (message: DigestMessage) => void
): Promise<void> {
  const hash = sha256.create()
  try {
    for (let start = 0; start < file.size; start += PIECE_BYTES) {
      const end = Math.min(start + PIECE_BYTES, file.size)
      hash.update(new Uint8Array(await file.slice(start, end).arrayBuffer()))
      post({ read: end })
    }
  } catch {
    // The file was moved or changed after it was chosen.
    return post({ unreadable: true })
  }
  const hex = Array.from(hash.digest(), (byte) =>
    byte.toString(16).padStart(2, "0")
  )
  post({ sha256: hex.join("") })
}
