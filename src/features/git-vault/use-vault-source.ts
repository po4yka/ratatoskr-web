import { useMemo } from "react"
import { useGateway } from "@/api/gateway/context"
import { vaultSource, type VaultSource } from "./vault-source"

export function useVaultSource(): VaultSource {
  const gateway = useGateway()
  return useMemo(() => vaultSource(gateway), [gateway])
}
