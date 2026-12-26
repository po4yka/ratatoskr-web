const DAY_MS = 86_400_000
const provider = "example-provider"

const windows = (dayUse, monthUse) => ({
  day: {
    ends_at: "2026-12-27T00:00:00Z",
    used_tokens: dayUse[0],
    allowed_tokens: 200_000,
    used_cost_micro_usd: dayUse[1],
    allowed_cost_micro_usd: 500_000,
  },
  month: {
    ends_at: "2027-01-01T00:00:00Z",
    used_tokens: monthUse[0],
    allowed_tokens: 4_000_000,
    used_cost_micro_usd: monthUse[1],
    allowed_cost_micro_usd: 10_000_000,
  },
})

const limits = [
  {
    limit: "new_work",
    purposes: ["inference", "question"],
    provider,
    model: "example/model-1",
    waiting: 3,
    ...windows([200_000, 312_400], [1_904_220, 4_120_000]),
  },
  {
    limit: "embeddings",
    purposes: ["embeddings"],
    provider,
    model: "example/vectors-1",
    waiting: 0,
    ...windows([4_100, 60], [88_300, 1_240]),
  },
]

const call = (daysAgo, purpose, [calls, input, output, cost]) => ({
  daysAgo,
  purpose,
  provider,
  model: purpose === "embeddings" ? "example/vectors-1" : "example/model-1",
  calls,
  input_tokens: input,
  output_tokens: output,
  cost_micro_usd: cost,
})
const calls = [
  call(40, "inference", [9, 61_000, 9_800, 141_000]),
  call(2, "inference", [14, 92_000, 15_200, 214_000]),
  call(1, "question", [2, 11_000, 900, 18_400]),
  call(0, "embeddings", [6, 4_100, 0, 60]),
  call(0, "inference", [21, 171_000, 29_000, 312_400]),
]

const today = Date.parse("2026-12-26T00:00:00Z")
const dateOf = (daysAgo) =>
  new Date(today - daysAgo * DAY_MS).toISOString().slice(0, 10)

/** The report of the costs for the last `days` days. */
export function modelUsage(days) {
  return {
    read_at: "2026-12-26T09:00:00Z",
    from: dateOf(days - 1),
    to: dateOf(0),
    recorded_since: "2026-10-01",
    limits,
    days: calls
      .filter(({ daysAgo }) => daysAgo < days)
      .map(({ daysAgo, ...rest }) => ({ date: dateOf(daysAgo), ...rest })),
  }
}
