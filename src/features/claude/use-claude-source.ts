import { useMemo } from "react"
import { useGateway } from "@/api/gateway/context"
import { claudeSource, type ClaudeSource } from "./claude-source"

export function useClaudeSource(): ClaudeSource {
  const gateway = useGateway()
  return useMemo(() => claudeSource(gateway), [gateway])
}
