import { useMemo } from "react"
import { useGateway } from "@/api/gateway/context"
import { digestsSource } from "./digests-source"

export function useDigestsSource() {
  const gateway = useGateway()
  return useMemo(() => digestsSource(gateway), [gateway])
}
