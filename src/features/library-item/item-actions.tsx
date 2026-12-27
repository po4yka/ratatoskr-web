import type { components } from "@/api/generated/schema"
import { Card } from "@/components/card"
import { PlainLink } from "@/components/plain-link"
import { ConfirmedRequest } from "./confirmed-request"
import { ItemDeletion } from "./item-deletion"

type Analysis = components["schemas"]["LibraryAnalysis"]

/** The way out of an older analysis. */
export function NewerAnalysis({ analysis }: { readonly analysis: Analysis }) {
  const { newer_analysis_id: newer } = analysis
  return newer == null ? null : (
    <p className="text-body">
      This is an older analysis.{" "}
      <PlainLink to={`/documents/${encodeURIComponent(newer)}`}>
        Open the newer analysis
      </PlainLink>
    </p>
  )
}

/** What a user can do with the whole item. */
export function ItemActions({ analysis }: { readonly analysis: Analysis }) {
  const { analysis_id, family, title } = analysis
  const path = `/v1/library/items/${encodeURIComponent(analysis_id)}`
  return (
    <Card title="This item">
      <div className="flex flex-wrap items-center gap-3">
        <ConfirmedRequest
          button="Analyse again…"
          failure={{
            refused: "No new analysis was started.",
            unknown: "a new analysis was started",
          }}
          from={analysis_id}
          labels={{
            keep: "Not now",
            remove: "Analyse again",
            pending: "Asking the server…",
          }}
          request={{ method: "POST", path: `${path}/reanalysis` }}
          title="Analyse this item again?"
          variant="default"
        >
          This is another paid call of a model, within the limits of your
          account. The library uses the text that it has. The analysis on this
          page stays until the new one is ready, and the new one takes its tags,
          highlights and places in collections.
        </ConfirmedRequest>
        <ItemDeletion
          family={family}
          name={title?.trim() || "this item"}
          path={path}
        />
      </div>
    </Card>
  )
}
