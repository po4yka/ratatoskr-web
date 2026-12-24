import { useId, useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface NameFormProps {
  readonly label: string
  readonly submitLabel: string
  /** The most characters that the server takes. */
  readonly limit: number
  readonly initial?: string
  readonly pending: boolean
  readonly isFocused?: boolean
  /** Answers whether the name stands. The field is empty again then. */
  readonly onSubmit: (name: string) => Promise<boolean>
  readonly children?: ReactNode
}

/** The name of a tag or a collection, for a new one or a new name. */
export function NameForm({
  label,
  submitLabel,
  limit,
  initial = "",
  pending,
  isFocused = false,
  onSubmit,
  children,
}: NameFormProps) {
  const id = useId()
  const [name, setName] = useState(initial)
  const [isWrong, setIsWrong] = useState(false)

  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        void onSubmit(name.trim()).then((stands) => {
          if (stands) setName("")
        })
      }}
    >
      <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1.5">
        <label className="text-caption font-medium" htmlFor={id}>
          {label}
        </label>
        <Input
          aria-describedby={`${id}-problem`}
          aria-invalid={isWrong || undefined}
          autoFocus={isFocused}
          id={id}
          onChange={(event) => {
            setIsWrong(false)
            setName(event.target.value)
          }}
          onInvalid={(event) => {
            event.preventDefault()
            setIsWrong(true)
          }}
          // One character that is not a space, and no more than the limit.
          pattern={`(?=.*\\S).{1,${limit}}`}
          required={true}
          value={name}
        />
        {isWrong ? (
          <p
            className="text-caption text-destructive"
            id={`${id}-problem`}
            role="alert"
          >
            {`Enter a name with at most ${limit} characters.`}
          </p>
        ) : null}
      </div>
      <Button disabled={pending} focusableWhenDisabled type="submit">
        {pending ? "Saving…" : submitLabel}
      </Button>
      {children}
    </form>
  )
}
