import { useCapabilities } from "@/capabilities/capabilities-context"
import { evaluateGate } from "@/capabilities/gating"
import { Card } from "@/components/card"
import { Problem } from "@/components/problem"
import { AskForm } from "./ask-form"

/** The form, or why there is none. The questions below it stay in every case. */
export function AskSection() {
  const { status, document, retry } = useCapabilities()
  const { state } = evaluateGate(
    { requires: "library.ask" },
    { status, document }
  )
  return (
    <Card title="Ask a question">
      {state === "available" ? <AskForm /> : null}
      {state === "pending" ? (
        <p role="status">Looking whether questions are taken</p>
      ) : null}
      {state === "undecidable" ? (
        <Problem onRetry={retry}>
          It is not known whether this installation takes questions.
        </Problem>
      ) : null}
      {state === "unavailable" ? (
        <p className="text-body">
          This installation takes no questions now. The ones that you asked stay
          here, and you can read and delete them.
        </p>
      ) : null}
    </Card>
  )
}
