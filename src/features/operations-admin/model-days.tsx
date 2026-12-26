import type { components } from "@/api/generated/schema"
import { columnMoney, purposeWord } from "./model-usage-words"
import type { ModelUsage } from "./inspection-source"

type Day = components["schemas"]["ModelDay"]

const CELL = "border border-border px-3 py-1.5"
const NUMBER = `${CELL} text-right tabular-nums`
const COLUMNS = ["Day", "Purpose", "Model"]
const NUMBERS = ["Calls", "Tokens in", "Tokens out", "Cost"]

const amounts = (day: Omit<Day, "date" | "purpose" | "provider" | "model">) => [
  day.calls.toLocaleString(),
  day.input_tokens.toLocaleString(),
  day.output_tokens.toLocaleString(),
  columnMoney(day.cost_micro_usd),
]

function Amounts({ of }: { readonly of: Parameters<typeof amounts>[0] }) {
  return amounts(of).map((amount, index) => (
    <td className={NUMBER} key={NUMBERS[index]}>
      {amount}
    </td>
  ))
}

function DayRow({ day }: { readonly day: Day }) {
  return (
    <tr>
      <th
        className={`${CELL} text-left font-normal whitespace-nowrap`}
        scope="row"
      >
        {day.date}
      </th>
      <td className={CELL}>{purposeWord(day.purpose)}</td>
      <td className={CELL}>
        {day.model}, {day.provider}
      </td>
      <Amounts of={day} />
    </tr>
  )
}

function totalOf(days: readonly Day[]) {
  const sum = (value: (day: Day) => number) =>
    days.reduce((total, day) => total + value(day), 0)
  return {
    calls: sum((day) => day.calls),
    input_tokens: sum((day) => day.input_tokens),
    output_tokens: sum((day) => day.output_tokens),
    cost_micro_usd: sum((day) => day.cost_micro_usd),
  }
}

/** The calls by day, the newest first. */
export function ModelDays({ usage }: { readonly usage: ModelUsage }) {
  const { days, from, to, recorded_since: since } = usage
  const rows = days.toSorted((a, b) => b.date.localeCompare(a.date))
  if (!since && rows.length === 0)
    return <p className="text-body">No paid call was ever recorded.</p>
  const first = since ? ` The first recorded call was on ${since}.` : ""
  if (rows.length === 0)
    return (
      <p className="text-body">
        No paid call was recorded in this time, {from} to {to}.{first}
      </p>
    )
  return (
    <div className="flex flex-col gap-3">
      <div
        aria-label="Calls by day"
        className="overflow-x-auto outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        role="region"
        tabIndex={0}
      >
        <table className="w-full border-collapse text-body">
          <caption className="pb-3 text-left text-subheading font-semibold">
            Calls by day, {from} to {to}
          </caption>
          <thead>
            <tr>
              {COLUMNS.map((name) => (
                <th className={`${CELL} text-left`} key={name} scope="col">
                  {name}
                </th>
              ))}
              {NUMBERS.map((name) => (
                <th className={NUMBER} key={name} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((day) => (
              <DayRow
                day={day}
                key={[day.date, day.purpose, day.provider, day.model].join(" ")}
              />
            ))}
          </tbody>
          <tfoot className="font-semibold">
            <tr>
              <th className={`${CELL} text-left`} colSpan={3} scope="row">
                Total
              </th>
              <Amounts of={totalOf(days)} />
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="text-body text-muted-foreground">
        A day without a call has no row.{first}
      </p>
    </div>
  )
}
