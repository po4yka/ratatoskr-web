import type { components } from "@/api/generated/schema"
import { Card } from "@/components/card"
import { Fact, Facts } from "@/components/facts"
import { When } from "@/features/sessions/site-session-group"
import { limitWord, money, purposeWord } from "./model-usage-words"

type Limit = components["schemas"]["ModelLimit"]

function Use({
  used,
  allowed,
  show,
}: {
  readonly used: number
  readonly allowed: number
  readonly show: (value: number) => string
}) {
  return (
    <>
      {show(used)} of {show(allowed)}
      {used < allowed ? null : ". The limit is reached."}
    </>
  )
}

function LimitCard({ limit }: { readonly limit: Limit }) {
  const { day, month } = limit
  const count = (value: number) => value.toLocaleString()
  return (
    <Card title={limitWord(limit.limit)}>
      <Facts>
        <Fact name="Money today">
          <Use
            allowed={day.allowed_cost_micro_usd}
            show={money}
            used={day.used_cost_micro_usd}
          />
        </Fact>
        <Fact name="Money this month">
          <Use
            allowed={month.allowed_cost_micro_usd}
            show={money}
            used={month.used_cost_micro_usd}
          />
        </Fact>
        <Fact name="Tokens today">
          <Use
            allowed={day.allowed_tokens}
            show={count}
            used={day.used_tokens}
          />
        </Fact>
        <Fact name="Tokens this month">
          <Use
            allowed={month.allowed_tokens}
            show={count}
            used={month.used_tokens}
          />
        </Fact>
        <Fact name="The next day begins">
          <When none="Unknown" value={day.ends_at} />
        </Fact>
        <Fact name="The next month begins">
          <When none="Unknown" value={month.ends_at} />
        </Fact>
        <Fact
          name={
            limit.limit === "embeddings"
              ? "Analyses without vectors"
              : "Waits for the limit"
          }
        >
          {count(limit.waiting)}
        </Fact>
        <Fact name="Used by">{limit.purposes.map(purposeWord).join(", ")}</Fact>
        <Fact name="Model">
          {limit.model}, {limit.provider}
        </Fact>
      </Facts>
    </Card>
  )
}

/** How much of each limit is used. Without a paid model there is none. */
export function ModelLimits({ limits }: { readonly limits: Limit[] }) {
  if (limits.length === 0)
    return (
      <p className="text-body">
        No paid model is configured, so there is no limit to show.
      </p>
    )
  return (
    <>
      <p className="max-w-2xl text-body text-muted-foreground">
        The limit that is reached first, money or tokens, stops the next call.
        Work can wait while a little of a limit is left.
      </p>
      {limits.map((limit) => (
        <LimitCard key={limit.limit} limit={limit} />
      ))}
    </>
  )
}
