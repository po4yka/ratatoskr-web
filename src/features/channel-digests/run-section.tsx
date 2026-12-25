import { useState } from "react"
import { useNavigate } from "react-router"
import { Card } from "@/components/card"
import { SelectField } from "@/components/select-field"
import { Button } from "@/components/ui/button"
import { useIdempotencyKey } from "@/features/notes/use-idempotency-key"
import { describeWriteFailure } from "@/lib/request-failure"
import { LANGUAGES } from "./digest-words"
import type { DigestLanguage, digestsSource } from "./digests-source"

const isLanguage = (value: string): value is DigestLanguage =>
  Object.hasOwn(LANGUAGES, value)

function RunControls({
  source,
}: {
  readonly source: ReturnType<typeof digestsSource>
}) {
  const navigate = useNavigate()
  const idempotency = useIdempotencyKey()
  const [language, setLanguage] = useState<DigestLanguage>("ru")
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function start() {
    if (pending) return
    setPending(true)
    setProblem(null)
    try {
      const operation = await source.run(language, idempotency.keyFor(language))
      idempotency.accepted()
      navigate(`/operations/${operation}`)
    } catch (failure) {
      setProblem(
        describeWriteFailure(failure, {
          refused: "The server did not take the request for a digest.",
          unknown: "a digest is being made",
        })
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          label="Language of the digest"
          onChange={(value) => {
            if (isLanguage(value)) setLanguage(value)
          }}
          value={language}
        >
          {Object.entries(LANGUAGES).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </SelectField>
        <Button
          disabled={pending}
          focusableWhenDisabled
          onClick={() => void start()}
        >
          Make a digest
        </Button>
        {pending ? <p role="status">Sending the request</p> : null}
      </div>
      {problem === null ? null : (
        <p className="text-body text-destructive" role="alert">
          {problem}
        </p>
      )}
    </>
  )
}

/** Asks for a digest now. Without a channel that is on it would be empty. */
export function RunSection({
  source,
  hasChannel,
}: {
  readonly source: ReturnType<typeof digestsSource>
  readonly hasChannel: boolean
}) {
  return (
    <Card title="A digest now">
      {hasChannel ? (
        <>
          <p className="text-body">
            It covers the last 24 hours of the channels that are on.
          </p>
          <RunControls source={source} />
        </>
      ) : (
        <p className="text-body">Switch a channel on to make a digest.</p>
      )}
    </Card>
  )
}
