import { createHash } from "node:crypto"

const OPERATION = "018f0000-0000-7000-8000-00000000e001"
const TOKEN = "rst_1c9d5b3k8qn2f7v4mz6hw0ys"
const EXPORTS =
  /^(\/v1\/(?:social-exports\/(?:instagram|threads)|ai-archives\/(?:chatgpt|claude)))(\/.*)?$/
const now = "2026-12-20T09:00:00Z"

let upload = null

export function resetExports() {
  upload = null
}

async function read(request) {
  const parts = []
  for await (const part of request) parts.push(part)
  return Buffer.concat(parts)
}

const received = () => [...upload.chunks.keys()].sort((a, b) => a - b)

/** The end of the upload checks the bytes, as Platform does. */
function finalize() {
  const bytes = Buffer.concat(received().map((at) => upload.chunks.get(at)))
  const computed = createHash("sha256").update(bytes).digest("hex")
  if (computed !== upload.sha256)
    return [
      200,
      {
        outcome: "digest_mismatch",
        declared_sha256_hex: upload.sha256,
        computed_sha256_hex: computed,
      },
    ]
  upload.isDelivered = true
  return [200, { outcome: "stored" }]
}

function answer(base, { rest, key, body }) {
  if (rest === undefined) {
    // The same key returns the import that lives, with its chunks.
    if (upload?.key !== key)
      upload = {
        base,
        key,
        sha256: JSON.parse(body).sha256,
        chunks: new Map(),
      }
    const upload_path = `${base}/${OPERATION}/uploads`
    return [202, { operation_id: OPERATION, status: "accepted", upload_path }]
  }
  if (upload === null) return [404, {}]
  if (rest.endsWith("/uploads"))
    return [
      201,
      {
        resumption_token: TOKEN,
        chunk_size_bytes: JSON.parse(body).chunk_size_bytes,
        expires_at: "2027-01-01T00:00:00Z",
      },
    ]
  if (rest.endsWith("/finalize")) return finalize()
  const index = Number(rest.split("/").pop())
  if (!rest.endsWith("/status")) upload.chunks.set(index, body)
  const status = {
    resumption_token: TOKEN,
    session_state: upload.isDelivered ? "finalized" : "open",
    received_chunks: received(),
    received_chunks_count: upload.chunks.size,
    missing_chunks_count: 0,
  }
  return [200, status]
}

const operation = () => ({
  operation_id: OPERATION,
  kind: upload?.base.startsWith("/v1/ai-archives")
    ? "ai_archive.import"
    : "social_export.import",
  status: upload?.isDelivered ? "succeeded" : "accepted",
  correlation_id: `operation:${OPERATION}`,
  retryable: false,
  cancellable: false,
  accepted_at: now,
  status_changed_at: now,
  results: [],
  ...(upload?.isDelivered ? { terminated_at: now } : {}),
})

/** Answers the routes of an export and of its operation, or returns false. */
export async function exportRoutes(request, response, path) {
  const reply = (code, body) => {
    response.writeHead(code, { "Content-Type": "application/json" })
    response.end(JSON.stringify(body))
    return true
  }
  if (path === `/v1/operations/${OPERATION}`) return reply(200, operation())
  const match = EXPORTS.exec(path)
  if (match === null) return false
  const key = request.headers["idempotency-key"]
  return reply(
    ...answer(match[1], { rest: match[2], key, body: await read(request) })
  )
}
