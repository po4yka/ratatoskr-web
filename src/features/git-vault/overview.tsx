import { Card } from "@/components/card"
import { Counts } from "@/components/counts"
import { Fact, Facts } from "@/components/facts"
import { Problem } from "@/components/problem"
import { sizeText } from "@/lib/size-text"
import { useList } from "@/lib/use-list"
import { useVaultSource } from "./use-vault-source"
import type { VaultOverview } from "./vault-source"
import { describeVaultFailure, stateText } from "./vault-words"

const spaceText = ({
  used_bytes,
  budget_bytes,
}: VaultOverview["space"]["mirrors"]) =>
  budget_bytes === null
    ? `${sizeText(used_bytes)}, without a configured limit`
    : `${sizeText(used_bytes)} of ${sizeText(budget_bytes)}`

function Report({ overview }: { readonly overview: VaultOverview }) {
  const { states, space } = overview
  const present = Object.entries(states).filter(([, count]) => count > 0)
  return (
    <>
      {present.length === 0 ? null : (
        <Counts
          counts={Object.fromEntries(
            present.map(([state, count]) => [stateText(state), count])
          )}
          label="Mirrors by state"
        />
      )}
      <Facts>
        <Fact name="Space for mirrors">{spaceText(space.mirrors)}</Fact>
        <Fact name="Space for snapshots">{spaceText(space.snapshots)}</Fact>
      </Facts>
      <p className="text-caption text-muted-foreground">
        The space is that of all users together. The mirrors are only yours.
      </p>
    </>
  )
}

/** The mirrors of the user by state, and the space of Vault. */
export function Overview() {
  const { value, failure, hasFailed, pending, refresh } = useList(
    useVaultSource().overview
  )
  return (
    <Card title="Overview">
      {pending ? <p role="status">Loading the overview</p> : null}
      {hasFailed ? (
        <Problem onRetry={refresh}>
          {describeVaultFailure(failure, "The overview could not load.")}
        </Problem>
      ) : null}
      {value === null ? null : <Report overview={value} />}
    </Card>
  )
}
