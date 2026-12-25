import { describeServiceFailure } from "@/lib/service-failure"
import { spaced } from "@/lib/words"
import type { DigestLanguage, DigestSummary } from "./digests-source"

export const describeDigestsFailure = (failure: unknown, fallback: string) =>
  describeServiceFailure(failure, { service: "Channel Digests", fallback })

/** `@name`, `t.me/name` or a name, as the server takes it. */
const CHANNEL = /^(?:(?:https?:\/\/)?t\.me\/|@)?([a-z][a-z0-9_]{4,31})\/?$/

/** The name of a public channel, or null for anything else. */
export const channelNameOf = (typed: string): string | null =>
  CHANNEL.exec(typed.trim().toLowerCase())?.[1] ?? null

// The failures of the recap in the contract of Knowledge.
const REASONS = new Map([
  ["manifest_unavailable", "the posts were not there any more"],
  ["manifest_integrity", "the posts did not pass the check"],
  ["unsupported_language", "the language is not supported"],
  ["context_budget", "the posts are too long for the model"],
  ["provider_unavailable", "the model did not answer"],
  ["provider_timeout", "the model did not answer in time"],
  ["invalid_output", "the answer of the model was not usable"],
  ["cost_budget", "the budget for the model is used up"],
  ["cancelled", "it was cancelled"],
])

const OUTCOMES = new Map<string, string>([
  ["completed", "Complete"],
  ["partial", "Partial: some posts are missing"],
])

/** How a digest ended. */
export function outcomeText({
  outcome,
  safe_failure_class: reason,
}: DigestSummary): string {
  if (outcome !== "failed") return OUTCOMES.get(outcome) ?? spaced(outcome)
  return reason == null
    ? "Failed"
    : `Failed: ${REASONS.get(reason) ?? spaced(reason)}`
}

export const LANGUAGES: Readonly<Record<DigestLanguage, string>> = {
  ru: "Russian",
  en: "English",
}

const TRIGGERS = new Map<string, string>([
  ["on_demand", "Asked for by you"],
  ["scheduled", "Daily digest"],
])

/** What started a digest, and the language that it was asked for in. */
export function originText({ trigger, output_language }: DigestSummary) {
  const origin = TRIGGERS.get(trigger) ?? spaced(trigger)
  return `${origin}, in ${LANGUAGES[output_language] ?? output_language}`
}

export const digestTitle = ({ created_at }: DigestSummary) =>
  `Digest of ${new Date(created_at).toLocaleString()}`

const WARNINGS = new Map([
  ["partial_acquisition", "Some channels could not be read completely."],
  [
    "context_omitted_sources",
    "Some posts did not fit, and the text does not use them.",
  ],
  ["conflicting_sources", "Some posts contradict each other."],
  ["edited_sources", "Some posts were edited after they came out."],
  ["limited_evidence", "The text rests on little evidence."],
])

export const warningText = (warning: string) =>
  WARNINGS.get(warning) ?? spaced(warning)
