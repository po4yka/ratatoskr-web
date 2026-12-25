import { createHash } from "node:crypto"

const FILES = "/v1/captures/files"
const TOKEN = "rst_0v8k4a2j9pm1d7n5tp3es6ua"

let session = null

export function resetFiles() {
  session = null
}

async function read(request) {
  const parts = []
  for await (const part of request) parts.push(part)
  return Buffer.concat(parts)
}

function status() {
  const received = [...session.chunks.keys()].sort((a, b) => a - b)
  return {
    resumption_token: TOKEN,
    session_state: "open",
    received_chunks: received,
    received_chunks_count: received.length,
    missing_chunks_count: 0,
  }
}

/** The end of the upload checks the bytes, as Platform does. */
function finalize(operation_id) {
  const bytes = Buffer.concat(
    status().received_chunks.map((index) => session.chunks.get(index))
  )
  const computed = createHash("sha256").update(bytes).digest("hex")
  const declared = session.request.digest.hex
  return computed === declared
    ? [202, { operation_id, status: "accepted" }]
    : [
        200,
        {
          outcome: "digest_mismatch",
          declared_sha256_hex: declared,
          computed_sha256_hex: computed,
        },
      ]
}

async function answer(request, { path, operation_id }) {
  const body = await read(request)
  if (path === FILES) {
    const key = request.headers["idempotency-key"]
    // The same key returns the session that lives, with its chunks.
    if (session?.key !== key)
      session = { key, request: JSON.parse(body), chunks: new Map() }
    return [
      201,
      {
        resumption_token: TOKEN,
        chunk_size_bytes: session.request.chunk_size_bytes,
        expires_at: "2027-01-01T00:00:00Z",
      },
    ]
  }
  if (session === null) return [404, {}]
  if (path.endsWith("/status")) return [200, status()]
  if (path.endsWith("/finalize")) return finalize(operation_id)
  const index = Number(path.split("/").pop())
  session.chunks.set(index, body)
  return [
    200,
    {
      resumption_token: TOKEN,
      chunk_index: index,
      received_chunks_count: session.chunks.size,
      idempotent_replay: false,
    },
  ]
}

/** The routes that take a file in chunks. */
export async function fileCapture(request, response, target) {
  const [code, body] = await answer(request, target)
  response.writeHead(code, { "Content-Type": "application/json" })
  response.end(JSON.stringify(body))
}
