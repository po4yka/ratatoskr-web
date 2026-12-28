import type { components } from "@/api/generated/schema"
import { renderLibrary, type Answers } from "./library-fixtures"

type Schemas = components["schemas"]
export type Subscription = Schemas["ChannelDigestSubscriptionView"]
type Result = Schemas["ChannelDigestResultSummary"]

const id = (tail: string) => `018f0000-0000-7000-8000-00000000${tail}`
export const OPERATION = id("d901")

export const active: Subscription = {
  subscription_id: id("d001"),
  channel_username: "garden_notes",
  enabled: true,
  read_state: "available",
  read_state_at: "2026-12-24T06:00:10Z",
}
export const inactive: Subscription = {
  subscription_id: id("d002"),
  channel_username: "old_news",
  enabled: false,
  read_state: "not_read_yet",
}
export const complete: Result = {
  result_id: id("d101"),
  run_id: id("d201"),
  outcome: "completed",
  created_at: "2026-12-24T06:05:00Z",
  window: {
    start_at: "2026-12-23T06:00:00Z",
    end_at: "2026-12-24T06:00:00Z",
  },
  output_language: "en",
  trigger: "scheduled",
}
export const partial: Result = {
  ...complete,
  result_id: id("d102"),
  outcome: "partial",
  trigger: "on_demand",
  created_at: "2026-12-23T06:05:00Z",
}
export const failed: Result = {
  ...complete,
  result_id: id("d103"),
  outcome: "failed",
  safe_failure_class: "provider_timeout",
  created_at: "2026-12-22T06:05:00Z",
}

const citation = (tail: string) => `channel-post-revision:${id(tail)}`
/** The digest of `partial`: one of its posts is not known any more. */
export const digest: Schemas["ChannelDigestResultView"] = {
  ...partial,
  recap_id: id("d301"),
  citation_count: 9,
  recap: {
    output_language: "en",
    headline: "Frost ends the season",
    overview: "Gardeners cover their beds.\nOne channel <b>disagrees</b>.",
    topics: [
      {
        label: "Frost",
        summary: "The first frost came early.",
        citations: [citation("d401"), citation("d402")],
      },
    ],
    notable_items: [
      {
        title: "A bed of clay",
        summary: "Clay holds the cold.",
        citations: [citation("d403")],
      },
    ],
    coverage: {
      channel_count: 2,
      selected_count: 12,
      included_count: 9,
      omitted_count: 3,
    },
    warnings: ["context_omitted_sources"],
  },
  sources: [
    {
      citation: citation("d401"),
      channel_username: "garden_notes",
      published_at: "2026-12-22T20:00:00Z",
      public_link: "https://t.me/garden_notes/41",
    },
    {
      citation: citation("d403"),
      channel_username: "garden_notes",
      published_at: "2026-12-22T21:00:00Z",
      public_link: "https://t.me/garden_notes/43",
    },
  ],
}

export const dailySchedule: Schemas["ScheduleInspectionSummary"] = {
  schedule_id: id("d501"),
  service_name: "ratatoskr-channel-digests",
  name: "daily-digest",
  owner_user_id: id("d601"),
  enabled: true,
  next_due_at: "2026-12-26T06:00:00Z",
}

const API = "/v1/channel-digests"
export const digests = {
  subscriptions: `GET ${API}/subscriptions`,
  results: `GET ${API}/results`,
  result: `GET ${API}/results/${partial.result_id}`,
  schedules: "GET /v1/admin/schedules",
  run: `POST ${API}/runs`,
  set: (name: string) => `PUT ${API}/subscriptions/${name}`,
  operation: `GET /v1/operations/${OPERATION}`,
}

export const operation = (
  changes: Partial<Schemas["OperationView"]> = {}
): Schemas["OperationView"] => ({
  operation_id: OPERATION,
  correlation_id: `operation:${OPERATION}`,
  kind: "channel_digest.subscription.set",
  status: "succeeded",
  stage: "applied",
  retryable: false,
  cancellable: false,
  item_removed: false,
  accepted_at: "2026-12-25T00:00:00Z",
  status_changed_at: "2026-12-25T00:00:01Z",
  ...changes,
})

/** Mount the application in a deployment that makes channel digests. */
export const renderDigests = (answers: Answers = {}, path = "/digests") =>
  renderLibrary(path, {
    "GET /v1/capabilities": () => ({
      capabilities: ["channel_digests.manage"],
      services: [],
    }),
    [digests.subscriptions]: () => ({ subscriptions: [active, inactive] }),
    [digests.results]: () => ({ results: [complete, partial, failed] }),
    [digests.result]: () => digest,
    [digests.run]: () => ({ operation_id: OPERATION, status: "accepted" }),
    [digests.operation]: () => operation(),
    ...answers,
  })
