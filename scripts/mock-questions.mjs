const API = "/v1/library/questions"
const id = (tail) => `018f0000-0000-7000-8000-00000000${tail}`
const asked_at = "2026-12-26T09:00:00Z"
const finished_at = "2026-12-26T09:00:20Z"

const answer = {
  statements: [
    {
      text: "Clay holds the cold for longer than sand, so its beds wake up later in spring. See example.org for more.",
      passages: [1, 2],
    },
    { text: "A thick cover of leaves keeps the frost out.", passages: [2] },
  ],
  passages: [
    {
      number: 1,
      analysis_id: id("f001"),
      block_id: "b1",
      family: "article",
      title: "Evidence at the boundary",
      added_on: "2026-12-01",
      text: "Clay keeps the cold. The details are at https://example.org/clay, says the author.",
    },
    {
      number: 2,
      analysis_id: id("f002"),
      family: "note",
      title: "Soil notes",
      added_on: "2026-11-02",
      text: "Sand is quick, clay is slow. Leaves help both.",
    },
  ],
}

let questions = []
let keys = new Map()

const question = (tail, text, rest) => ({
  question_id: id(tail),
  question: text,
  families: [],
  asked_at,
  ...rest,
})

export function resetQuestions() {
  keys = new Map()
  questions = [
    question("a101", "How does clay hold the cold?", {
      state: "answered",
      finished_at,
      search: "hybrid",
      answer,
    }),
    question("a102", "What did I save about the moon?", {
      state: "nothing_found",
      finished_at,
      search: "text",
    }),
    question("a103", "Which beds need leaves?", {
      state: "failed",
      finished_at,
      families: ["note"],
      failure: { reason: "limit_reached", retry_at: "2026-12-27T00:00:00Z" },
    }),
  ]
}
resetQuestions()

function ask(request, { question: text, families }) {
  const key = request.headers["idempotency-key"]
  if (!key) return [400, { code: "platform.request.invalid", retryable: false }]
  if (!keys.has(key)) {
    keys.set(key, id(`a2${String(keys.size).padStart(2, "0")}`))
    questions.unshift({
      ...question("", text, { state: "queued", families: families ?? [] }),
      question_id: keys.get(key),
    })
  }
  return [202, questions.find((one) => one.question_id === keys.get(key))]
}

/** Each read brings a question that waits one step further. */
function look(found) {
  const seen = { ...found }
  if (found.state === "queued") found.state = "running"
  else if (found.state === "running")
    Object.assign(found, {
      state: "answered",
      finished_at,
      search: "hybrid",
      answer,
    })
  return seen
}

/** The list leaves the passages out. */
const listed = ({ answer: held, ...rest }) =>
  held ? { ...rest, answer: { statements: held.statements } } : rest

async function respond(request, { pathname }, readJson) {
  const questionId = pathname.slice(API.length + 1)
  if (questionId === "")
    return request.method === "POST"
      ? ask(request, await readJson(request))
      : [200, { items: questions.map(listed) }]
  if (request.method === "DELETE") {
    questions = questions.filter((one) => one.question_id !== questionId)
    return [204]
  }
  const found = questions.find((one) => one.question_id === questionId)
  return found === undefined
    ? [404, { code: "platform.resource.not_found", retryable: false }]
    : [200, look(found)]
}

/** Answers the routes of the questions, or returns false. */
export async function questionRoutes(request, response, { url, readJson }) {
  if (url.pathname !== API && !url.pathname.startsWith(`${API}/`)) return false
  const [status, body] = await respond(request, url, readJson)
  response.writeHead(status, { "Content-Type": "application/json" })
  response.end(body === undefined ? undefined : JSON.stringify(body))
  return true
}
