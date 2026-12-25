import { act, render, screen } from "@testing-library/react"
import { useLayoutEffect } from "react"
import { describe, expect, it } from "vitest"
import { gatewayOf } from "@/test/app-harness"
import { fullDeployment } from "./capability-fixtures"
import { CapabilitiesProvider, useCapabilities } from "./capabilities-context"

const LOST = { kind: "offline" }
const online = () => window.dispatchEvent(new Event("online"))

/** A gateway whose reads the test answers one by one. */
function readsByHand() {
  const reads: { answer: () => void; lose: () => void }[] = []
  const gateway = gatewayOf(
    () =>
      new Promise((resolve, reject) =>
        reads.push({
          answer: () => resolve(fullDeployment),
          lose: () => reject(LOST),
        })
      )
  )
  return { gateway, reads }
}

function Probe({ onFailed }: { readonly onFailed?: () => void }) {
  const { status } = useCapabilities()
  // It runs after the commit and before the passive effects of the provider.
  useLayoutEffect(() => {
    if (status === "failed") onFailed?.()
  }, [status, onFailed])
  return <p>status: {status}</p>
}

const settle = (step: () => void) => act(async () => step())

describe("the network comes back around a lost read", () => {
  it("reads again when it comes back as the failure shows", async () => {
    const { gateway, reads } = readsByHand()
    render(
      <CapabilitiesProvider gateway={gateway}>
        <Probe onFailed={online} />
      </CapabilitiesProvider>
    )
    await settle(() => reads[0].lose())
    expect(reads).toHaveLength(2)

    await settle(() => reads[1].answer())
    expect(screen.getByText("status: ready")).toBeInTheDocument()
  })

  it("reads once more when it came back during the read that fails", async () => {
    const { gateway, reads } = readsByHand()
    render(
      <CapabilitiesProvider gateway={gateway}>
        <Probe />
      </CapabilitiesProvider>
    )
    await settle(online)
    expect(reads).toHaveLength(1)
    await settle(() => reads[0].lose())
    expect(reads).toHaveLength(2)
    expect(screen.getByText("status: loading")).toBeInTheDocument()

    // The same return of the network brings no third read.
    await settle(() => reads[1].lose())
    expect(reads).toHaveLength(2)
    expect(screen.getByText("status: failed")).toBeInTheDocument()
  })

  it("keeps the document of a read that it came back during", async () => {
    const { gateway, reads } = readsByHand()
    render(
      <CapabilitiesProvider gateway={gateway}>
        <Probe />
      </CapabilitiesProvider>
    )
    await settle(online)
    await settle(() => reads[0].answer())
    expect(reads).toHaveLength(1)
    expect(screen.getByText("status: ready")).toBeInTheDocument()
  })
})
