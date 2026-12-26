import { RecordPage } from "@/components/record-page"
import { AnswerSection } from "./answer-section"
import { QuestionRemoval } from "./question-removal"
import { QuestionState } from "./question-state"
import { describeQuestionsFailure, questionName } from "./question-words"
import { useQuestion } from "./use-question"

/** `/ask/:questionId`: one question, and its answer once it is there. */
export function QuestionPage({ id }: { readonly id: string }) {
  const reading = useQuestion(id)
  return (
    <RecordPage
      back={{ to: "/ask", label: "All questions" }}
      describe={describeQuestionsFailure}
      missing="There is no such question, or it is not one of yours."
      noun="question"
      record={reading.record}
      titleOf={questionName}
    >
      {(question) => (
        <>
          <QuestionState question={question} reading={reading} />
          {question.answer == null ? null : (
            <AnswerSection answer={question.answer} />
          )}
          <QuestionRemoval question={question} />
        </>
      )}
    </RecordPage>
  )
}
