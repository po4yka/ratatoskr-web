import { randomBytes, randomUUID } from "node:crypto"
import { createServer } from "node:http"
import { digestRoutes, digestSchedule, resetDigests } from "./mock-digests.mjs"
import { exportRoutes, resetExports } from "./mock-exports.mjs"
import { feedRoutes, resetFeeds } from "./mock-feeds.mjs"
import { itemAnswer, resetItems } from "./mock-items.mjs"
import { modelUsage } from "./mock-model-usage.mjs"
import { questionRoutes, resetQuestions } from "./mock-questions.mjs"
import { fileCapture, resetFiles } from "./mock-files.mjs"
import {
  repositoryAction,
  repositoryPreview,
  resetSources,
  sourceAnalysis,
  sourceAnswer,
} from "./mock-sources.mjs"

const host = "127.0.0.1"
const port = Number.parseInt(process.env.MOCK_PLATFORM_PORT ?? "4310", 10)
const webOrigin = process.env.MOCK_WEB_ORIGIN ?? "http://127.0.0.1:4173"
// A passkey needs a host name, so its test opens the client at `localhost`.
const webOrigins = [webOrigin, webOrigin.replace("127.0.0.1", "localhost")]
const allowedScenarios = new Set(["owner", "member", "degraded", "unavailable"])
const sessionCookie = "__Host-ratatoskr-session"
const requests = []
let scenario = "owner"

const now = "2026-08-27T12:00:00Z"
const ids = {
  owner: "018f0000-0000-7000-8000-000000000001",
  member: "018f0000-0000-7000-8000-000000000002",
  operation: "018f0000-0000-7000-8000-000000000101",
  partial: "018f0000-0000-7000-8000-000000000102",
  capture: "018f0000-0000-7000-8000-000000000103",
  schedule: "018f0000-0000-7000-8000-000000000201",
  audit: "018f0000-0000-7000-8000-000000000301",
}

// The browser session of Platform (its docs/specs/browser-sessions.md): a code
// works once, and a refresh replaces the credential of the same session.
const firstSessions = () =>
  new Map([
    ["owner-credential", { role: "owner", id: ids.owner }],
    ["member-credential", { role: "member", id: ids.member }],
  ])
const firstCodes = () =>
  new Map([
    ["0WNER0000001", "owner"],
    ["MEMBER000001", "member"],
  ])
let sessions = firstSessions()
let codes = firstCodes()
let webSignIn = true
let minted = 0

const status = () => ({
  generated_at: now,
  state:
    scenario === "unavailable"
      ? "unavailable"
      : scenario === "degraded"
        ? "degraded"
        : "operational",
  components: [
    { id: "api", state: "operational", observed_at: now, stale: false },
    {
      id: "storage",
      state: scenario === "unavailable" ? "unavailable" : "operational",
      observed_at: now,
      stale: false,
    },
    {
      id: "command_delivery",
      state: scenario === "degraded" ? "degraded" : "operational",
      observed_at: now,
      stale: scenario === "degraded",
    },
    {
      id: "connected_services",
      state: "operational",
      observed_at: now,
      stale: false,
    },
  ],
})

const operationPage = {
  items: [
    {
      operation_id: ids.operation,
      owner_user_id: ids.owner,
      kind: "content.document.extract",
      status: "failed",
      accepted_at: now,
      status_changed_at: now,
      failure_code: "content.extraction.failed",
    },
    {
      operation_id: ids.partial,
      owner_user_id: ids.member,
      kind: "social.source.sync",
      status: "partially_succeeded",
      accepted_at: now,
      status_changed_at: now,
    },
  ],
  next_cursor: null,
}

const schedulePage = {
  items: [
    {
      schedule_id: ids.schedule,
      service_name: "ratatoskr-social",
      name: "daily_sync",
      owner_user_id: ids.owner,
      enabled: false,
      next_due_at: now,
      last_outcome: "failed",
    },
    digestSchedule(ids.owner),
  ],
  next_cursor: null,
}

const auditPage = {
  items: [
    {
      audit_event_id: ids.audit,
      occurred_at: now,
      action: "operation.read",
      target_kind: "operation",
      target_id: ids.operation,
      outcome: "allowed",
      correlation_id: `correlation:${ids.audit}`,
    },
  ],
  next_cursor: null,
}

const siteList = {
  sites: [
    {
      site_id: "blog",
      submitted_manifest_sha256: "2".repeat(64),
      approved_manifest_sha256: "2".repeat(64),
      approval_state: "approved",
    },
  ],
}

const blogManifest = {
  site_id: "blog",
  manifest_sha256: "2".repeat(64),
  hostname: "blog.example.org",
  publications: ["notes"],
  capabilities: [
    "pages.read",
    "search.publication",
    "draft.read",
    "notes.edit",
  ],
}

const sessionList = {
  sessions: [
    {
      session_id: "018f0000-0000-7000-8000-00000000a001",
      kind: "site_owner",
      site_id: "blog",
      hostname: "blog.example.org",
      device: null,
      issued_at: now,
      expires_at: now,
      last_seen_at: now,
    },
    {
      session_id: "018f0000-0000-7000-8000-00000000a002",
      kind: "browser",
      site_id: null,
      hostname: null,
      device: null,
      issued_at: now,
      expires_at: now,
      last_seen_at: null,
    },
  ],
  next_cursor: null,
}

const firstDevices = () => [
  {
    device_id: "018f0000-0000-7000-8000-00000000d001",
    kind: "browser_extension",
    display_name: "Work laptop",
    created_at: now,
    last_seen_at: now,
  },
  {
    device_id: "018f0000-0000-7000-8000-00000000d002",
    kind: "mobile",
    display_name: null,
    created_at: now,
    last_seen_at: null,
  },
]
let devices = firstDevices()

function deviceRoutes(request, response, pathname) {
  if (pathname === "/v1/devices" && request.method === "GET")
    return send(response, 200, { devices, next_cursor: null })
  if (pathname === "/v1/devices/pairing-codes" && request.method === "POST")
    return send(response, 201, {
      code: "synthetic-pairing-code-000000000000000000001",
      expires_at: "2099-01-01T00:00:00Z",
    })
  const left = devices.filter(
    (device) => pathname !== `/v1/devices/${device.device_id}`
  )
  if (request.method !== "DELETE" || left.length === devices.length)
    return error(
      response,
      404,
      "platform.resource.not_found",
      "The requested resource does not exist."
    )
  devices = left
  return send(response, 204)
}

const analysisId = "018f0000-0000-7000-8000-00000000f001"
const documentId = "018f0000-0000-7000-8000-00000000f101"
const articleTitle = "Evidence at the boundary"
let readState = "unread"
let favorite = false
let captureStatus = "running"

/** The capture of the owner: its analysis runs until the owner stops it. */
function captureRoutes(request, response, url) {
  const capture = `/v1/operations/${ids.capture}`
  const view = () => ({
    operation_id: ids.capture,
    kind: "content.capture.submit",
    status: captureStatus,
    stage: captureStatus === "running" ? "analysis" : null,
    correlation_id: `operation:${ids.capture}`,
    retryable: false,
    cancellable: captureStatus === "running",
    item_removed: false,
    accepted_at: now,
    status_changed_at: now,
    results: [
      { result_kind: "content.document", target: `document:${documentId}` },
    ],
    ...(captureStatus === "running" ? {} : { terminated_at: now }),
  })
  if (url.pathname === capture) return send(response, 200, view())
  if (url.pathname === `${capture}/cancel` && request.method === "POST") {
    // The service confirms the stop only after this answer.
    const before = view()
    captureStatus = "cancelled"
    return send(response, 202, before)
  }
  return error(
    response,
    404,
    "platform.resource.not_found",
    "The requested resource does not exist."
  )
}

const libraryAnalysis = {
  analysis_id: analysisId,
  family: "article",
  contract_version: "article_v1",
  provider: "example-provider",
  model: "example-model",
  document_id: documentId,
  title: articleTitle,
  analyzed_at: now,
  source_url: "https://archive.example/evidence",
  result: {
    summary: "A reader needs the evidence beside the text.",
    key_points: [
      { text: "The source is named.", source_block_indexes: [1] },
      { text: "The tail is marked.", source_block_indexes: [6] },
    ],
  },
  citations: [
    { path: "/key_points/0", block_id: "b1" },
    { path: "/key_points/1", block_id: "b6" },
  ],
}

const libraryEntry = (block_id, fields) => ({
  block_id,
  in_context: true,
  continues: false,
  ...fields,
})
const libraryParts = [
  [
    { kind: "heading", level: 1, text: "Why evidence" },
    { kind: "paragraph", text: "The address of the source stays visible." },
    {
      kind: "code",
      language: "toml",
      text: `[reader]\nurl = "https://archive.example/${"long-".repeat(24)}"`,
    },
    {
      kind: "table",
      header: ["Field", "Meaning", "A column that needs some room"],
      rows: [["in_context", "The analysis saw the block", "yes"]],
    },
    {
      kind: "list",
      ordered: true,
      items: [
        { depth: 0, text: "Read" },
        { depth: 1, text: "Mark" },
      ],
    },
    { kind: "quote", text: "Show what you know." },
  ].map((fields, index) => libraryEntry(`b${index}`, fields)),
  [
    libraryEntry("b6", {
      kind: "paragraph",
      text: "The analysis did not get this sentence.",
      in_context: false,
    }),
  ],
]

const readingId = "018f0000-0000-7000-8000-00000000f301"
const secondId = "018f0000-0000-7000-8000-00000000f002"
let tags = []
let itemTags = []
let collections = []
function resetLibrary() {
  tags = [{ id: "018f0000-0000-7000-8000-00000000f201", name: "Evidence" }]
  itemTags = [tags[0].id]
  collections = [
    { id: readingId, name: "Reading", items: [analysisId, secondId] },
  ]
}
resetLibrary()

const missing = (response) =>
  error(
    response,
    404,
    "platform.resource.not_found",
    "The requested resource does not exist."
  )
const noContent = (response) => response.writeHead(204).end()
const pageOf = (url, items) => {
  const limit = Number(url.searchParams.get("limit") ?? 25)
  const offset = Number(url.searchParams.get("offset") ?? 0)
  return {
    items: items.slice(offset, offset + limit),
    limit,
    offset,
    has_more: offset + limit < items.length,
  }
}

/** The tags or the collections: the list, and a name that is new or changes. */
async function namedRoutes(request, response, { url, id, kind }) {
  const objects = kind === "tag" ? tags : collections
  if (id === undefined && request.method === "GET")
    return send(
      response,
      200,
      pageOf(
        url,
        objects.map((object) => ({
          [`${kind}_id`]: object.id,
          name: object.name,
          item_count:
            object.items?.length ?? Number(itemTags.includes(object.id)),
          ...(kind === "tag" ? {} : { updated_at: now }),
        }))
      )
    )
  const known = objects.find((object) => object.id === id)
  if (id !== undefined && known === undefined) return missing(response)
  if (request.method === "DELETE") {
    objects.splice(objects.indexOf(known), 1)
    itemTags = itemTags.filter((tag) => tag !== id)
    return noContent(response)
  }
  const name = (await readJson(request)).name.trim()
  const same = (object) => object.name.toLowerCase() === name.toLowerCase()
  if (objects.some((object) => object !== known && same(object)))
    return error(
      response,
      409,
      "platform.library.name_taken",
      "The name is in use."
    )
  if (known !== undefined) {
    known.name = name
    return noContent(response)
  }
  const created = { id: randomUUID(), name, items: [] }
  if (kind === "tag") delete created.items
  objects.unshift(created)
  return send(response, 201, { [`${kind}_id`]: created.id, name })
}

/** The documents of one collection, and the place of one of them. */
async function collectionItems(request, response, { url, id, item }) {
  const collection = collections.find((known) => known.id === id)
  if (collection === undefined) return missing(response)
  if (item === undefined)
    return send(response, 200, {
      name: collection.name,
      item_count: collection.items.length,
      ...pageOf(
        url,
        collection.items.map((analysis, position) => ({
          position,
          analysis_id: analysis,
          document_id: documentId,
          title: analysis === analysisId ? articleTitle : "A second document",
          read_state: analysis === analysisId ? readState : "unread",
        }))
      ),
    })
  const rest = collection.items.filter((analysis) => analysis !== item)
  if (request.method === "DELETE") {
    collection.items = rest
    return noContent(response)
  }
  const { position } = await readJson(request)
  const at = position ?? collection.items.indexOf(item)
  rest.splice(at === -1 ? rest.length : at, 0, item)
  collection.items = rest
  return noContent(response)
}

function organizeRoutes(request, response, url) {
  const [root, id, , item] = url.pathname.split("/").slice(3)
  if (root === "tags")
    return namedRoutes(request, response, { url, id, kind: "tag" })
  if (item !== undefined || (id !== undefined && request.method === "GET"))
    return collectionItems(request, response, { url, id, item })
  return namedRoutes(request, response, { url, id, kind: "collection" })
}

/** The library of the owner: one article, with a document of two parts. */
async function libraryRoutes(request, response, url) {
  const item = `/v1/library/items/${analysisId}`
  if (/^\/v1\/library\/(tags|collections)(\/|$)/.test(url.pathname))
    return organizeRoutes(request, response, url)
  if (url.pathname.startsWith(`${item}/tags/`)) {
    const tag = url.pathname.slice(`${item}/tags/`.length)
    itemTags = itemTags.filter((known) => known !== tag)
    if (request.method === "PUT") itemTags.push(tag)
    return noContent(response)
  }
  if (url.pathname === "/v1/library/search") {
    const query = url.searchParams.get("q")
    const wanted = url.searchParams.get("read_state") ?? readState
    const tag = url.searchParams.get("tag_id")
    const found =
      (tag === null || itemTags.includes(tag)) &&
      wanted === readState &&
      (query === null || query === "evidence")
    const match = {
      analysis_id: analysisId,
      document_id: documentId,
      title: articleTitle,
      read_state: readState,
      ...(query === null
        ? {}
        : { snippet: "Why <b>evidence</b> matters", score: 0.5 }),
    }
    return send(response, 200, {
      items: found ? [match] : [],
      limit: 25,
      offset: 0,
      has_more: false,
    })
  }
  if (url.pathname === item)
    return send(response, 200, {
      ...libraryAnalysis,
      read_state: readState,
      favorite,
      tags: tags
        .filter(({ id }) => itemTags.includes(id))
        .map(({ id, name }) => ({ tag_id: id, name })),
    })
  if (url.pathname === `${item}/document`) {
    const offset = Number(url.searchParams.get("offset") ?? 0)
    return send(response, 200, {
      analysis_id: analysisId,
      document_id: documentId,
      title: articleTitle,
      language: "en",
      blocks: libraryParts[offset] ?? [],
      next_offset: offset + 1 < libraryParts.length ? offset + 1 : null,
    })
  }
  if (url.pathname === `${item}/read-state` && request.method === "PUT") {
    readState = (await readJson(request)).read_state
    return send(response, 200, { read_state: readState })
  }
  if (url.pathname === `${item}/favorite` && request.method === "PUT") {
    favorite = (await readJson(request)).favorite
    return send(response, 200, { favorite })
  }
  return error(
    response,
    404,
    "platform.resource.not_found",
    "The requested resource does not exist."
  )
}

let passkeys = []
let challenges = new Map()

/** A challenge of 32 bytes, as WebAuthn carries it in JSON. */
function newChallenge() {
  const id = randomUUID()
  const challenge = randomBytes(32).toString("base64url")
  challenges.set(id, challenge)
  return { id, challenge }
}

/** Takes the challenge that the authenticator signed. It works once. */
function takeChallenge(id, credential) {
  const challenge = challenges.get(id)
  challenges.delete(id)
  const data = Buffer.from(credential.response.clientDataJSON, "base64url")
  return challenge !== undefined && JSON.parse(data).challenge === challenge
}

const missingRoute = (response) =>
  error(
    response,
    404,
    "platform.route.not_found",
    "The requested route does not exist."
  )

/** The mock checks the challenge and the credential id, not the signature. */
async function passkeySignIn(request, response, pathname) {
  if (request.method !== "POST" || scenario !== "owner")
    return missingRoute(response)
  if (pathname === "/v1/sessions/passkey/challenges") {
    const { id, challenge } = newChallenge()
    return send(response, 201, {
      challenge_id: id,
      public_key: {
        challenge,
        rpId: "localhost",
        allowCredentials: [],
        userVerification: "required",
      },
      expires_at: now,
    })
  }
  const { challenge_id, credential } = await readJson(request)
  const known = passkeys.find((passkey) => passkey.credential === credential.id)
  if (!takeChallenge(challenge_id, credential) || known === undefined)
    return unauthenticated(response)
  known.last_used_at = now
  return grant(response, 201, { role: "owner", id: "session-passkey" })
}

const summaryOf = ({ passkey_id, name, created_at, last_used_at }) => ({
  passkey_id,
  name,
  created_at,
  last_used_at,
})

async function passkeyRoutes(request, response, pathname) {
  if (pathname === "/v1/passkeys/registrations") {
    const { challenge } = newChallenge()
    challenges.set("registration", challenge)
    return send(response, 201, {
      public_key: {
        rp: { id: "localhost", name: "Ratatoskr" },
        user: { id: "b3duZXI", name: "owner", displayName: "owner" },
        challenge,
        pubKeyCredParams: [{ type: "public-key", alg: -7 }],
        excludeCredentials: passkeys.map(({ credential }) => ({
          type: "public-key",
          id: credential,
        })),
        authenticatorSelection: {
          residentKey: "required",
          requireResidentKey: true,
          userVerification: "required",
        },
        attestation: "none",
      },
      expires_at: now,
    })
  }
  if (pathname === "/v1/passkeys" && request.method === "GET")
    return send(response, 200, { passkeys: passkeys.map(summaryOf) })
  if (pathname === "/v1/passkeys" && request.method === "POST") {
    const { name, credential } = await readJson(request)
    if (!takeChallenge("registration", credential))
      return error(response, 400, "platform.request.invalid", "Start again.")
    const added = {
      passkey_id: randomUUID(),
      name,
      created_at: now,
      last_used_at: null,
      credential: credential.id,
    }
    passkeys.push(added)
    return send(response, 201, summaryOf(added))
  }
  passkeys = passkeys.filter(
    ({ passkey_id }) => pathname !== `/v1/passkeys/${passkey_id}`
  )
  return send(response, 204)
}

function send(response, code, body, cookie) {
  response.writeHead(code, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json",
    ...(cookie === undefined ? {} : { "Set-Cookie": cookie }),
  })
  response.end(body === undefined ? undefined : JSON.stringify(body))
}

function error(response, code, errorCode, message) {
  send(response, code, {
    code: errorCode,
    message,
    retryable: code >= 500,
    partial_effects: false,
  })
}

async function readJson(request) {
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")
}

/** The credential in the session cookie of a request, if it has one. */
function credentialOf(request) {
  for (const pair of (request.headers.cookie ?? "").split(";")) {
    const [name, value] = pair.trim().split("=")
    if (name === sessionCookie) return value
  }
  return undefined
}

function sessionOf(request) {
  return webSignIn ? sessions.get(credentialOf(request)) : undefined
}

function found(response, answer) {
  return answer === null
    ? error(response, 404, "mock.not_found", "There is no such record.")
    : send(response, 200, answer)
}

function isOwner(request) {
  return sessionOf(request)?.role === "owner"
}

const setCookie = (value, maxAge) =>
  `${sessionCookie}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${maxAge}`

/** Open or renew a session: the credential goes into the cookie alone. */
function grant(response, code, session) {
  minted += 1
  const credential = `credential-${minted}`
  sessions.set(credential, session)
  const body = {
    session_id: session.id,
    user_id: session.role === "owner" ? ids.owner : ids.member,
    issued_at: now,
    expires_at: now,
  }
  return send(response, code, body, setCookie(credential, 604800))
}

const unauthenticated = (response) =>
  error(
    response,
    401,
    "platform.auth.unauthenticated",
    "Authentication is required."
  )

async function openSession(request, response) {
  const { code } = await readJson(request)
  const canonical = String(code)
    .replace(/[\s-]/g, "")
    .toUpperCase()
    .replaceAll("O", "0")
    .replace(/[IL]/g, "1")
  const role = codes.get(canonical)
  if (role === undefined) return unauthenticated(response)
  codes.delete(canonical)
  sessions.delete(credentialOf(request))
  return grant(response, 201, { role, id: `session-${canonical}` })
}

async function browserSession(request, response, pathname) {
  const session = sessionOf(request)
  if (pathname === "/v1/sessions/browser" && request.method === "POST")
    return openSession(request, response)
  if (pathname === "/v1/sessions/browser" && request.method === "DELETE") {
    sessions.delete(credentialOf(request))
    return send(response, 204, undefined, setCookie("", 0))
  }
  if (session === undefined) return unauthenticated(response)
  sessions.delete(credentialOf(request))
  return grant(response, 200, session)
}

const isForged = (request) =>
  !["GET", "HEAD", "OPTIONS"].includes(request.method) &&
  (request.headers["x-ratatoskr-web-request"] !== "1" ||
    !webOrigins.includes(request.headers.origin))

async function control(request, response, pathname) {
  if (pathname === "/__mock/health") return send(response, 200, { ready: true })
  if (pathname === "/__mock/requests" && request.method === "GET")
    return send(response, 200, requests)
  if (pathname === "/__mock/reset" && request.method === "POST") {
    requests.length = 0
    scenario = "owner"
    resetSources()
    sessions = firstSessions()
    codes = firstCodes()
    devices = firstDevices()
    passkeys = []
    challenges = new Map()
    readState = "unread"
    favorite = false
    resetLibrary()
    resetItems()
    captureStatus = "running"
    resetFiles()
    resetExports()
    resetDigests()
    resetFeeds()
    resetQuestions()
    webSignIn = true
    return send(response, 200, { scenario })
  }
  if (pathname === "/__mock/web-sign-in/off" && request.method === "POST") {
    webSignIn = false
    return send(response, 200, { webSignIn })
  }
  if (pathname === "/__mock/scenario" && request.method === "POST") {
    const next = (await readJson(request)).scenario
    if (!allowedScenarios.has(next))
      return error(response, 400, "mock.scenario.invalid", "Unknown scenario.")
    scenario = next
    return send(response, 200, { scenario })
  }
  return false
}

async function route(request, response) {
  const url = new URL(request.url ?? "/", `http://${host}:${port}`)
  if (url.pathname.startsWith("/__mock/"))
    return control(request, response, url.pathname)

  requests.push({
    method: request.method,
    path: url.pathname,
    authenticated: credentialOf(request) !== undefined,
  })
  const signInRoute = url.pathname.startsWith("/v1/sessions/browser")
  if (signInRoute && !webSignIn)
    return error(
      response,
      404,
      "platform.route.not_found",
      "The requested route does not exist."
    )
  if (isForged(request))
    return error(
      response,
      403,
      "platform.auth.forbidden",
      "The request did not come from the web client."
    )
  if (url.pathname.startsWith("/v1/sessions/passkey"))
    return passkeySignIn(request, response, url.pathname)
  if (signInRoute) return browserSession(request, response, url.pathname)
  if (url.pathname === "/v1/status") return send(response, 200, status())
  if (sessionOf(request) === undefined) return unauthenticated(response)
  if (url.pathname === "/v1/capabilities") {
    return send(response, 200, {
      api_version: "1",
      minimum_client_versions: { web: "0.0.1", mobile: "0.0.1" },
      services: isOwner(request)
        ? [
            "chatgpt",
            "claude",
            "github",
            "instagram",
            "threads",
            "vault",
            "x",
          ].map((service) => ({
            service,
            document: null,
            // Vault has no capability document.
            stale: service === "vault",
          }))
        : [],
      capabilities: isOwner(request)
        ? [
            "platform.audit.inspect",
            "platform.model_usage.inspect",
            "platform.operations.inspect",
            "platform.schedules.inspect",
            "content.submit",
            "content.submit_file",
            "library.ask",
            "library.read_state",
            "library.search",
            "sessions.passkeys",
            "sites.manage",
            "channel_digests.manage",
            "feeds.manage",
            "ai_archives.chatgpt",
            "ai_archives.claude",
            "social_exports.instagram",
            "social_exports.threads",
          ]
        : [],
    })
  }
  if (url.pathname.startsWith("/v1/admin/") && !isOwner(request)) {
    return error(
      response,
      403,
      "platform.auth.forbidden",
      "Owner access is required."
    )
  }
  if (url.pathname === "/v1/sessions") return send(response, 200, sessionList)
  if (isOwner(request) && (await exportRoutes(request, response, url.pathname)))
    return undefined
  if (
    isOwner(request) &&
    (await digestRoutes(request, response, { url, readJson }))
  )
    return undefined
  if (
    isOwner(request) &&
    (await feedRoutes(request, response, { url, readJson }))
  )
    return undefined
  if (
    isOwner(request) &&
    (await questionRoutes(request, response, { url, readJson }))
  )
    return undefined
  if (url.pathname.startsWith("/v1/captures/files") && isOwner(request))
    return fileCapture(request, response, {
      path: url.pathname,
      operation_id: ids.capture,
    })
  if (url.pathname === "/v1/operations" && isOwner(request))
    return send(response, 200, { operations: [], next_cursor: null })
  const answer = isOwner(request)
    ? itemAnswer({ method: request.method, path: url.pathname, analysisId })
    : null
  if (answer !== null)
    return answer[1] === null
      ? found(response, null)
      : send(response, ...answer)
  if (url.pathname.startsWith("/v1/operations/") && isOwner(request))
    return captureRoutes(request, response, url)
  if (url.pathname.startsWith("/v1/library/sources/") && isOwner(request))
    return found(response, sourceAnalysis(url.pathname, analysisId))
  if (request.method === "POST" && isOwner(request)) {
    if (url.pathname === "/v1/gh/repositories/preview")
      return found(response, repositoryPreview(await readJson(request)))
    if (url.pathname === "/v1/gh/repositories/actions")
      return found(response, repositoryAction(await readJson(request)))
  }
  if (
    /^\/v1\/(chatgpt|claude|gh|instagram|threads|vault|x)\//.test(
      url.pathname
    ) &&
    isOwner(request)
  )
    return found(response, sourceAnswer(url))
  if (url.pathname.startsWith("/v1/library/") && isOwner(request))
    return libraryRoutes(request, response, url)
  if (url.pathname.startsWith("/v1/passkeys") && isOwner(request))
    return passkeyRoutes(request, response, url.pathname)
  if (url.pathname.startsWith("/v1/devices"))
    return deviceRoutes(request, response, url.pathname)
  if (url.pathname.startsWith("/v1/sites") && !isOwner(request)) {
    return error(
      response,
      403,
      "platform.auth.forbidden",
      "Owner access is required."
    )
  }
  if (url.pathname === "/v1/sites") return send(response, 200, siteList)
  if (url.pathname === "/v1/sites/blog/manifest")
    return send(response, 200, blogManifest)
  if (url.pathname === "/v1/admin/operations")
    return send(response, 200, operationPage)
  if (url.pathname === "/v1/admin/schedules")
    return send(response, 200, schedulePage)
  if (url.pathname === "/v1/admin/audit-events")
    return send(response, 200, auditPage)
  if (url.pathname === "/v1/admin/model-usage")
    return send(
      response,
      200,
      modelUsage(Number(url.searchParams.get("days") ?? 31))
    )
  return error(
    response,
    404,
    "platform.route.not_found",
    "The requested route does not exist."
  )
}

const server = createServer((request, response) => {
  route(request, response).catch(() =>
    error(response, 500, "mock.internal", "Mock request failed.")
  )
})

server.listen(port, host, () =>
  process.stdout.write(`mock Platform listening on ${host}:${port}\n`)
)
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => server.close(() => process.exit(0)))
}
