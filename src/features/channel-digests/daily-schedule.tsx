import { useCallback, useMemo } from "react"
import { useGateway } from "@/api/gateway/context"
import { useCapabilities } from "@/capabilities/capabilities-context"
import { Card } from "@/components/card"
import { Problem } from "@/components/problem"
import {
  createInspectionSource,
  type ScheduleInspectionPage,
} from "@/features/operations-admin/inspection-source"
import { When } from "@/features/sessions/site-session-group"
import { describeFailure } from "@/lib/request-failure"
import { useList } from "@/lib/use-list"

type Schedule = ScheduleInspectionPage["items"][number]

const isDaily = ({ service_name, name }: Schedule) =>
  service_name === "ratatoskr-channel-digests" && name === "daily-digest"

/** The route has no filter. An empty answer means that there is no schedule. */
async function dailySchedules(
  source: ReturnType<typeof createInspectionSource>,
  signal: AbortSignal
): Promise<readonly Schedule[]> {
  let cursor: string | null = null
  do {
    const page: ScheduleInspectionPage = await source.schedules(cursor, signal)
    const found = page.items.filter(isDaily)
    if (found.length > 0) return found
    cursor = page.next_cursor ?? null
  } while (cursor !== null)
  return []
}

function Next({ schedule }: { readonly schedule: Schedule | undefined }) {
  if (schedule === undefined)
    return <p className="text-body">No daily digest is scheduled.</p>
  if (!schedule.enabled)
    return <p className="text-body">The schedule is switched off.</p>
  return (
    <p className="text-body">
      The next one comes <When none="soon" value={schedule.next_due_at} />.
    </p>
  )
}

function Schedules() {
  const gateway = useGateway()
  const source = useMemo(() => createInspectionSource(gateway), [gateway])
  const { value, failure, hasFailed, pending, refresh } = useList(
    useCallback(
      (signal: AbortSignal) => dailySchedules(source, signal),
      [source]
    )
  )
  return (
    <Card title="Daily digest">
      {pending ? <p role="status">Loading the schedule</p> : null}
      {hasFailed ? (
        <Problem onRetry={refresh}>
          {describeFailure(failure, "The schedule could not load.")}
        </Problem>
      ) : null}
      {value === null ? null : <Next schedule={value[0]} />}
    </Card>
  )
}

/** When the next daily digest comes, for those who may see the schedules. */
export function DailySchedule() {
  const { document } = useCapabilities()
  return document?.capabilities.includes("platform.schedules.inspect") ? (
    <Schedules />
  ) : null
}
