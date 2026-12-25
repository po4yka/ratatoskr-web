import { upstreamText } from "./claude-words"

/** The state at Claude, when it is another than the usual one. */
export function UpstreamNote({ state }: { readonly state: string }) {
  return state === "present" ? null : (
    <p className="text-caption break-words text-muted-foreground">
      {upstreamText(state)}
    </p>
  )
}
