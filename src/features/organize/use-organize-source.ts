import { useMemo } from "react"
import { useGateway } from "@/api/gateway/context"
import { organizeSource, type OrganizeSource } from "./organize-source"

export function useOrganizeSource(): OrganizeSource {
  const gateway = useGateway()
  return useMemo(() => organizeSource(gateway), [gateway])
}
