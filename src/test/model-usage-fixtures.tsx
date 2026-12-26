import type { components } from "@/api/generated/schema"
import { ownerCapabilities, renderOwnerView } from "./owner-view-harness"

type Usage = components["schemas"]["ModelUsage"]
type Window = components["schemas"]["ModelLimitWindow"]

export const day: Window = {
  ends_at: "2026-12-27T00:00:00Z",
  used_tokens: 12000,
  allowed_tokens: 200000,
  used_cost_micro_usd: 12_300,
  allowed_cost_micro_usd: 500_000,
}
const month: Window = {
  ends_at: "2027-01-01T00:00:00Z",
  used_tokens: 4_000_000,
  allowed_tokens: 4_000_000,
  used_cost_micro_usd: 1_250_000,
  allowed_cost_micro_usd: 10_000_000,
}
export const limit: Usage["limits"][number] = {
  limit: "new_work",
  purposes: ["inference", "question"],
  provider: "example-provider",
  model: "example/model-1",
  waiting: 3,
  day,
  month,
}
export const call: Usage["days"][number] = {
  date: "2026-12-25",
  purpose: "inference",
  provider: "example-provider",
  model: "example/model-1",
  calls: 4,
  input_tokens: 9000,
  output_tokens: 1000,
  cost_micro_usd: 1_000_000,
}
export const usage: Usage = {
  read_at: "2026-12-26T09:00:00Z",
  from: "2026-11-26",
  to: "2026-12-26",
  recorded_since: "2026-10-01",
  limits: [limit],
  days: [
    call,
    {
      ...call,
      date: "2026-12-26",
      purpose: "embeddings",
      output_tokens: 0,
      cost_micro_usd: 20,
    },
  ],
}

export const openModelUsage = (
  response: object | ((path: string) => Promise<unknown>) = usage,
  search = ""
) =>
  renderOwnerView({
    path: `/ops/model-usage${search}`,
    response,
    capabilities: {
      ...ownerCapabilities,
      capabilities: ["platform.model_usage.inspect"],
    },
  })
