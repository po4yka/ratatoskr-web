import { useMemo } from "react"
import { useGateway } from "@/api/gateway/context"
import { socialSource, type Provider, type SocialSource } from "./social-source"

export function useSocialSource(provider: Provider): SocialSource {
  const gateway = useGateway()
  return useMemo(() => socialSource(gateway, provider), [gateway, provider])
}
