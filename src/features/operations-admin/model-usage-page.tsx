import { useCallback, useMemo } from "react"
import { useSearchParams } from "react-router"
import { useGateway } from "@/api/gateway/context"
import { SelectField } from "@/components/select-field"
import { When } from "@/features/sessions/site-session-group"
import {
  InspectionFailure,
  InspectionHeader,
  InspectionPending,
} from "./inspection-layout"
import { createInspectionSource, type ModelUsage } from "./inspection-source"
import { ModelDays } from "./model-days"
import { ModelLimits } from "./model-limits"
import { useInspectionPage } from "./use-inspection-page"

const DEFAULT_DAYS = 31
const MOST_DAYS = 92
const CHOICES = [7, DEFAULT_DAYS, MOST_DAYS]

/** The days of the address. A number that Platform refuses is not sent. */
function daysOf(search: URLSearchParams): number {
  const days = Number(search.get("days") ?? DEFAULT_DAYS)
  return Number.isInteger(days) && days >= 1 && days <= MOST_DAYS
    ? days
    : DEFAULT_DAYS
}

function Report({ days }: { readonly days: number }) {
  const gateway = useGateway()
  const source = useMemo(() => createInspectionSource(gateway), [gateway])
  const read = useCallback(
    (_cursor: string | null, signal: AbortSignal) =>
      source.modelUsage(days, signal),
    [days, source]
  )
  const { state, retry } = useInspectionPage<ModelUsage>(read)
  if (state.kind === "loading") return <InspectionPending label="the costs" />
  if (state.kind === "failed")
    return <InspectionFailure failure={state.failure} retry={retry} />
  return (
    <>
      <p className="text-caption text-muted-foreground">
        As of <When none="an unknown time" value={state.page.read_at} />
      </p>
      <ModelLimits limits={state.page.limits} />
      <ModelDays usage={state.page} />
    </>
  )
}

export default function ModelUsagePage() {
  const [search, setSearch] = useSearchParams()
  const days = daysOf(search)
  const choices = CHOICES.includes(days)
    ? CHOICES
    : [...CHOICES, days].sort((a, b) => a - b)
  return (
    <section className="flex flex-col gap-6 py-4">
      <InspectionHeader
        description="What the paid models of this installation cost. The money is an estimate from the configured prices, not a bill. Days and months are in UTC. A clock time is in your own time zone."
        title="Model costs"
      />
      <SelectField
        label="Days in the table"
        onChange={(value) => setSearch({ days: value })}
        value={String(days)}
      >
        {choices.map((choice) => (
          <option key={choice} value={choice}>
            {choice} days
          </option>
        ))}
      </SelectField>
      <Report days={days} key={days} />
    </section>
  )
}
