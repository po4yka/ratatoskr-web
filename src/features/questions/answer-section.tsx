import { useId } from "react"
import { Card } from "@/components/card"
import { PlainLink } from "@/components/plain-link"
import { familyWord } from "@/lib/families"
import type { Answer, Passage } from "./questions-source"

/** A piece of a source. All of its text is plain, and no part of it a link. */
function PassageItem({ passage }: { readonly passage: Passage }) {
  const id = useId()
  return (
    <li className="flex min-w-0 flex-col gap-1 border-l border-border pl-4">
      <p className="text-body font-medium break-words" id={id}>
        {passage.title}
      </p>
      <p className="text-caption text-muted-foreground">
        {`${familyWord(passage.family)}. Came into the library on ${passage.added_on}.`}
      </p>
      <details className="text-body">
        <summary
          aria-describedby={id}
          className="min-h-7 cursor-pointer rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Text of the passage
        </summary>
        <p className="mt-1 break-words whitespace-pre-wrap">{passage.text}</p>
      </details>
      <PlainLink describedBy={id} to={`/documents/${passage.analysis_id}`}>
        Open the document
      </PlainLink>
    </li>
  )
}

function Passages({
  numbers,
  passages,
}: {
  readonly numbers: readonly number[]
  readonly passages: readonly Passage[]
}) {
  return (
    <ul aria-label="Passages" className="flex min-w-0 flex-col gap-4">
      {numbers.map((number) => {
        const passage = passages.find((one) => one.number === number)
        return passage === undefined ? (
          <li className="text-body text-muted-foreground" key={number}>
            {`Passage ${number} did not come with the answer.`}
          </li>
        ) : (
          <PassageItem key={number} passage={passage} />
        )
      })}
    </ul>
  )
}

/** The statements of the model, each with the passages that it cites. */
export function AnswerSection({ answer }: { readonly answer: Answer }) {
  return (
    <Card title="Answer">
      <p className="text-body text-muted-foreground">
        A model wrote the statements. Nothing proves that the passages say the
        same, so read them too.
      </p>
      <ol aria-label="Statements" className="flex flex-col gap-6">
        {answer.statements.map(({ text, passages }, index) => (
          <li
            className="grid gap-4 border-t border-border pt-5 md:grid-cols-2"
            key={index}
          >
            <p className="min-w-0 text-body break-words whitespace-pre-wrap">
              {text}
            </p>
            <Passages numbers={passages} passages={answer.passages ?? []} />
          </li>
        ))}
      </ol>
    </Card>
  )
}
