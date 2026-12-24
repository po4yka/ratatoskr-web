import type { ReaderSource } from "./reader-source"
import { StoredState } from "./stored-state"

const ON = {
  is: "Favorite",
  done: "Added to favorites.",
  ask: "Add to favorites",
}
const OFF = {
  is: "Not a favorite",
  done: "Removed from favorites.",
  ask: "Remove from favorites",
}

/** Whether the analysis is a favorite. Its route has no capability name. */
export function FavoriteControl({
  source,
  initial,
}: {
  readonly source: ReaderSource
  readonly initial: boolean
}) {
  return (
    <StoredState
      initial={initial}
      off={OFF}
      on={ON}
      onStore={source.setFavorite}
      subject="favorite"
    />
  )
}
