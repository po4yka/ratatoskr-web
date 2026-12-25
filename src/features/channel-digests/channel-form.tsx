import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { channelNameOf } from "./digest-words"

/** Takes a public channel. Nothing is sent for anything else. */
export function ChannelForm({
  pending,
  onAdd,
}: {
  readonly pending: boolean
  /** Answers whether the server took it. The field is empty again then. */
  readonly onAdd: (name: string) => Promise<boolean>
}) {
  const id = useId()
  const [typed, setTyped] = useState("")
  const [isWrong, setIsWrong] = useState(false)

  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        const name = channelNameOf(typed)
        setIsWrong(name === null)
        if (name !== null)
          void onAdd(name).then((isTaken) => {
            if (isTaken) setTyped("")
          })
      }}
    >
      <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1.5">
        <label className="text-caption font-medium" htmlFor={id}>
          Public channel
        </label>
        <Input
          aria-describedby={`${id}-help`}
          aria-invalid={isWrong || undefined}
          autoCapitalize="none"
          autoComplete="off"
          id={id}
          maxLength={60}
          onChange={(event) => {
            setIsWrong(false)
            setTyped(event.target.value)
          }}
          required
          spellCheck={false}
          value={typed}
        />
        <p
          className={
            isWrong
              ? "text-caption text-destructive"
              : "text-caption text-muted-foreground"
          }
          id={`${id}-help`}
          role={isWrong ? "alert" : undefined}
        >
          {isWrong
            ? "Enter the name of a public channel: 5 to 32 letters, digits or underscores, and a letter first. An invite link does not work."
            : "The name, such as @example, or its address at t.me."}
        </p>
      </div>
      <Button disabled={pending} focusableWhenDisabled type="submit">
        Add the channel
      </Button>
      {pending ? <p role="status">Sending the change</p> : null}
    </form>
  )
}
