import { Card } from "@/components/card"
import { Fact, Facts } from "@/components/facts"
import { Button } from "@/components/ui/button"
import { When } from "@/features/sessions/site-session-group"
import { familyWord } from "@/lib/families"
import {
  describeQuestionsFailure,
  questionName,
  stateText,
} from "./question-words"
import type { Question } from "./questions-source"
import type { useQuestion } from "./use-question"

/** Only the spend limit has a time or a way out. */
function LimitNote({ failure }: { readonly failure: Question["failure"] }) {
  if (failure?.reason !== "limit_reached") return null
  return failure.retry_at == null ? (
    " Only a higher limit helps."
  ) : (
    <>
      {" "}
      It has room again <When none="later" value={failure.retry_at} />.
    </>
  )
}

/** The question, how it does, and the way to look again. */
export function QuestionState({
  question,
  reading: { failure, isResting, look },
}: {
  readonly question: Question
  readonly reading: ReturnType<typeof useQuestion>
}) {
  const isCut = questionName(question) !== question.question
  return (
    <Card title="Question">
      {isCut ? (
        <p className="text-body break-words whitespace-pre-wrap">
          {question.question}
        </p>
      ) : null}
      <p className="text-body font-medium" role="status">
        {stateText(question)}
        <LimitNote failure={question.failure} />
      </p>
      {isResting ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-body">
            The answer comes later. This page reads it when you come back to it
            or look again.
          </p>
          <Button onClick={look} variant="outline">
            Look again
          </Button>
        </div>
      ) : null}
      {failure === null ? null : (
        <p className="text-body text-destructive" role="alert">
          {describeQuestionsFailure(
            failure,
            "The last look at the question failed."
          )}
        </p>
      )}
      <Facts>
        <Fact name="Asked">
          <When none="At an unknown time" value={question.asked_at} />
        </Fact>
        <Fact name="Kinds of sources">
          {question.families.length === 0
            ? "The whole library"
            : question.families.map(familyWord).join(", ")}
        </Fact>
      </Facts>
      {question.search === "text" ? (
        <p className="text-body text-muted-foreground">
          The library was searched by words alone. A source in another language
          can be missing.
        </p>
      ) : null}
    </Card>
  )
}
