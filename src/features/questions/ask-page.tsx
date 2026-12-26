import { useCallback } from "react"
import { useParams } from "react-router"
import { Card } from "@/components/card"
import { CursorList } from "@/components/cursor-list"
import { Entry } from "@/components/entry"
import { When } from "@/features/sessions/site-session-group"
import { useCursorList } from "@/lib/use-cursor-list"
import { AskSection } from "./ask-section"
import { QuestionPage } from "./question-page"
import {
  describeQuestionsFailure,
  questionName,
  stateText,
} from "./question-words"
import type { Question } from "./questions-source"
import { useQuestionsSource } from "./use-questions-source"

function QuestionRow({ question }: { readonly question: Question }) {
  return (
    <Entry title={questionName(question)} to={`/ask/${question.question_id}`}>
      <p className="text-body">{stateText(question)}</p>
      <p className="text-caption text-muted-foreground">
        Asked <When none="at an unknown time" value={question.asked_at} />
      </p>
    </Entry>
  )
}

function Overview() {
  const source = useQuestionsSource()
  const list = useCursorList(
    useCallback(
      (cursor: string | null, signal: AbortSignal) =>
        source.page(cursor, signal),
      [source]
    ),
    true
  )
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-heading-sm font-semibold">Ask your library</h1>
      <AskSection />
      <Card title="Your questions">
        <CursorList
          describe={describeQuestionsFailure}
          empty="You have asked nothing yet."
          label="Questions"
          list={list}
        >
          {(question) => (
            <QuestionRow key={question.question_id} question={question} />
          )}
        </CursorList>
      </Card>
    </section>
  )
}

/** `/ask`: the form and the questions of the user, or one of them. */
export default function AskPage() {
  const { questionId } = useParams()
  return questionId === undefined ? (
    <Overview />
  ) : (
    <QuestionPage id={questionId} key={questionId} />
  )
}
