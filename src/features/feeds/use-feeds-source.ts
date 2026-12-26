import { useMemo } from "react"
import { useGateway } from "@/api/gateway/context"
import { feedsSource } from "./feeds-source"

export function useFeedsSource() {
  const gateway = useGateway()
  return useMemo(() => feedsSource(gateway), [gateway])
}
