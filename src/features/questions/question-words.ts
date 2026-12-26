import type { HttpApiError } from "@/api/gateway/errors"
import { describeFailure, describeWriteFailure } from "@/lib/request-failure"
import { spaced } from "@/lib/words"
import type { Question } from "./questions-source"

const MOST_IN_A_NAME = 120

/** The name of a question. A long one is cut, by characters and not by halves. */
export function questionName({ question }: Question): string {
  const characters = Array.from(question)
  return characters.length <= MOST_IN_A_NAME
    ? question
    : `${characters.slice(0, MOST_IN_A_NAME).join("").trimEnd()}…`
}

const STATES = new Map([
  ["queued", "Waiting for its turn."],
  ["running", "Looking in your library."],
  ["answered", "Answered."],
  ["nothing_found", "Your library says nothing about this question."],
  [
    "withdrawn",
    "A source that the model got was deleted, and the answer with it.",
  ],
])
const REASONS = new Map([
  ["limit_reached", "the spend limit of the models is used up"],
  ["provider_unavailable", "the model could not be asked"],
  ["invalid_answer", "no answer passed the checks"],
  ["search_timeout", "the search took too long"],
  [
    "expired",
    "the question waited too long for its turn. You can ask it again",
  ],
])

/** What became of a question. A reason that is not known is left out. */
export function stateText({ state, failure }: Question): string {
  if (state !== "failed") return STATES.get(state) ?? spaced(state)
  const reason = REASONS.get(failure?.reason ?? "")
  return reason === undefined ? "Failed." : `Failed: ${reason}.`
}

export const describeQuestionsFailure = (
  failure: unknown,
  fallback = "The questions could not load."
) => describeFailure(failure, fallback)

export function describeAskFailure(failure: unknown): string {
  const { code } = (failure ?? {}) as Partial<HttpApiError>
  if (code === "platform.library.open_question_limit_reached")
    return "5 of your questions wait for an answer. Ask again when one of them has ended."
  const text = describeWriteFailure(failure, {
    refused: "The server did not take the question.",
    unknown: "the question was asked",
  })
  return text.startsWith("No answer came")
    ? `${text} You can send it again: the same question is not asked twice.`
    : text
}
