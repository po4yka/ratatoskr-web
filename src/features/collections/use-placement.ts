import type { RefObject } from "react"
import type { OrganizeSource } from "@/features/organize/organize-source"
import { useChange } from "@/features/organize/use-change"
import {
  describeOrganizeFailure,
  untilGone,
} from "@/features/organize/write-failure"
import type { PlacedItem } from "./collection-row"

/** The changes of the places in one collection. The server keeps the order. */
export function usePlacement(
  source: OrganizeSource,
  {
    collectionId,
    refresh,
    outcome,
  }: {
    collectionId: string
    refresh: () => void
    outcome: RefObject<HTMLElement | null>
  }
) {
  const change = useChange()
  return {
    change,
    move: ({ analysisId, title }: PlacedItem, position: number) =>
      void change.run(
        async () => {
          await source.place(collectionId, { analysisId, position })
          refresh()
          return `${title} is now at place ${position + 1}.`
        },
        (failure) => {
          // The order here can be the wrong one, also after a refusal.
          refresh()
          return describeOrganizeFailure(failure, {
            thing: "document",
            refused: "The document was not moved.",
            unknown: "the document was moved",
          })
        }
      ),
    async takeOut({ analysisId, title }: PlacedItem) {
      const stands = await change.run(
        async () => {
          await untilGone(source.takeOut(collectionId, analysisId))
          refresh()
          return `${title} is out of this collection. It stays in your archive.`
        },
        (failure) =>
          describeOrganizeFailure(failure, {
            thing: "document",
            refused: "The document was not taken out.",
            unknown: "the document was taken out",
          })
      )
      // The button that had the focus is gone with its row.
      if (stands) outcome.current?.focus()
    },
  }
}
