import { useId, useState } from "react"
import { useNavigate } from "react-router"
import { Button } from "@/components/ui/button"
import type { Family } from "./questions-source"
import { useAsking } from "./use-asking"

const KINDS: readonly (readonly [Family, string])[] = [
  ["article", "Articles"],
  ["repository", "Repositories"],
  ["social", "Social posts"],
  ["ai_archive_conversation", "Archived conversations"],
  ["ai_archive_project", "Archived projects"],
  ["note", "Notes"],
]

function Kinds({
  chosen,
  onChange,
}: {
  readonly chosen: readonly Family[]
  readonly onChange: (families: Family[]) => void
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-caption font-medium">
        Only these kinds of sources
      </legend>
      <p className="text-caption text-muted-foreground">
        Without a choice, the whole library is searched.
      </p>
      <div className="flex flex-wrap gap-x-5 gap-y-1">
        {KINDS.map(([family, words]) => (
          <label
            className="inline-flex min-h-7 items-center gap-2 text-body"
            key={family}
          >
            <input
              checked={chosen.includes(family)}
              className="size-6 accent-primary"
              onChange={({ target }) =>
                onChange(
                  KINDS.map(([one]) => one).filter((one) =>
                    one === family ? target.checked : chosen.includes(one)
                  )
                )
              }
              type="checkbox"
            />
            {words}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Takes one question. The answer comes on the page of the question. */
export function AskForm() {
  const id = useId()
  const navigate = useNavigate()
  const { pending, problem, ask } = useAsking(
    ({ question_id }) => void navigate(`/ask/${question_id}`)
  )
  const [text, setText] = useState("")
  const [families, setFamilies] = useState<Family[]>([])
  return (
    <form
      className="flex flex-col items-start gap-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void ask(text, families)
      }}
    >
      <div className="flex w-full min-w-0 flex-col gap-1.5">
        <label className="text-caption font-medium" htmlFor={id}>
          Your question
        </label>
        <textarea
          aria-describedby={`${id}-help`}
          className="min-h-24 w-full rounded-lg border border-input bg-background px-3 py-2 text-body outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          id={id}
          maxLength={1000}
          onChange={(event) => setText(event.target.value)}
          required={true}
          value={text}
        />
        <p className="text-caption text-muted-foreground" id={`${id}-help`}>
          At most 1000 characters. A model reads passages of your library and
          writes the answer. That can cost money.
        </p>
      </div>
      <Kinds chosen={families} onChange={setFamilies} />
      <Button disabled={pending} focusableWhenDisabled type="submit">
        {pending ? "Sending the question…" : "Ask the library"}
      </Button>
      {problem === null ? null : (
        <p className="text-body text-destructive" role="alert">
          {problem}
        </p>
      )}
    </form>
  )
}
