import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { ChangeOutcome } from "./change-outcome"
import { NameForm } from "./name-form"
import { useChange } from "./use-change"
import { describeOrganizeFailure } from "./write-failure"

/** The button that opens the form for a new name in its place. */
export function Rename({
  name,
  thing,
  limit,
  onRename,
}: {
  readonly name: string
  readonly thing: "tag" | "collection"
  readonly limit: number
  readonly onRename: (name: string) => Promise<unknown>
}) {
  const [isOpen, setIsOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)
  const change = useChange()

  useEffect(() => {
    if (wasOpen.current && !isOpen) button.current?.focus()
    wasOpen.current = isOpen
  }, [isOpen])

  if (!isOpen)
    return (
      <Button
        aria-label={`Rename ${name}`}
        onClick={() => setIsOpen(true)}
        ref={button}
        variant="outline"
      >
        Rename
      </Button>
    )
  return (
    <div className="flex w-full flex-col gap-3">
      <NameForm
        initial={name}
        isFocused
        label={`New name of ${name}`}
        limit={limit}
        onSubmit={async (next) => {
          const stands = await change.run(
            async () => {
              await onRename(next)
              return ""
            },
            (failure) =>
              describeOrganizeFailure(failure, {
                thing,
                refused: `The ${thing} was not renamed.`,
                unknown: `the ${thing} was renamed`,
              })
          )
          if (stands) setIsOpen(false)
          return false
        }}
        pending={change.pending}
        submitLabel="Save the name"
      >
        <Button onClick={() => setIsOpen(false)} variant="outline">
          Keep the old name
        </Button>
      </NameForm>
      <ChangeOutcome change={change} />
    </div>
  )
}
