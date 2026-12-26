import { useRef } from "react"
import { useNavigate } from "react-router"
import { Card } from "@/components/card"
import { RemovalDialog } from "@/components/removal-dialog"
import { Button } from "@/components/ui/button"
import { untilGone } from "@/features/organize/write-failure"
import { describeWriteFailure } from "@/lib/request-failure"
import { useRemoval } from "@/lib/use-removal"
import type { Question } from "./questions-source"
import { useQuestionsSource } from "./use-questions-source"

/** Deletes the question with its answer, after a question. */
export function QuestionRemoval({ question }: { readonly question: Question }) {
  const source = useQuestionsSource()
  const navigate = useNavigate()
  const nothing = useRef<HTMLElement>(null)
  const removal = useRemoval<Question>({
    async remove({ question_id }) {
      await untilGone(source.delete(question_id))
      return ""
    },
    onGone: () => void navigate("/ask"),
    describe: (failure) =>
      describeWriteFailure(failure, {
        refused: "The question was not deleted.",
        unknown: "the question was deleted",
      }),
  })
  return (
    <Card title="Delete">
      <Button
        className="self-start"
        onClick={() => removal.ask(question)}
        variant="destructive"
      >
        Delete the question…
      </Button>
      <RemovalDialog
        labels={{
          keep: "Keep the question",
          remove: "Delete the question",
          pending: "Deleting the question…",
        }}
        outcomeRef={nothing}
        removal={removal}
        title="Delete this question?"
      >
        The question and its answer are deleted for good. The sources stay in
        your library.
      </RemovalDialog>
    </Card>
  )
}
