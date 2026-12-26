import { useMemo } from "react"
import { useGateway } from "@/api/gateway/context"
import { questionsSource } from "./questions-source"

export function useQuestionsSource() {
  const gateway = useGateway()
  return useMemo(() => questionsSource(gateway), [gateway])
}
