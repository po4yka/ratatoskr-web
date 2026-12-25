import { useMemo } from "react"
import { useGateway } from "@/api/gateway/context"
import { githubSource, type GithubSource } from "./github-source"

export function useGithubSource(): GithubSource {
  const gateway = useGateway()
  return useMemo(() => githubSource(gateway), [gateway])
}
