/** The state of a stored publication, as display text. */
const STATE_TEXT: Readonly<Record<string, string>> = {
  active: "Active",
  suspended: "Suspended",
}

/** The state of a stored publication, and what a suspension means. */
export function PublicationState({ state }: { readonly state: string }) {
  return (
    <>
      <p className="text-body">
        State: <span className="font-medium">{STATE_TEXT[state] ?? state}</span>
      </p>
      {state === "suspended" ? (
        <p className="text-body text-destructive" role="note">
          The vault connection of this publication was removed. A new release
          fails until you select a vault connection and save the publication.
          The current release keeps its pages.
        </p>
      ) : null}
    </>
  )
}
