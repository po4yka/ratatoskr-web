import { describe, expect, it, vi } from "vitest"
import type { GatewayRequest } from "@/api/gateway/client"
import { gatewayOf } from "@/test/app-harness"
import { listOf, nameTaken, tag } from "@/test/library-fixtures"
import { organizeSource } from "./organize-source"

describe("a creation whose name is in use", () => {
  it("walks the pages up to the object with this name", async () => {
    const run = vi.fn(async ({ method, query }: GatewayRequest) => {
      if (method === "POST") throw nameTaken
      return query?.offset === 0
        ? listOf([{ ...tag, tag_id: "a", name: "Art" }], true)
        : listOf([tag])
    })

    await expect(
      organizeSource(gatewayOf(run)).tags.create(" evidence ")
    ).resolves.toEqual({ value: tag, isNew: false })
    expect(run.mock.calls.map(([{ query }]) => query)).toEqual([
      undefined,
      { limit: 100, offset: 0 },
      { limit: 100, offset: 1 },
    ])
  })

  it("keeps the refusal when no page has the name", async () => {
    const run = async ({ method }: GatewayRequest) => {
      if (method === "POST") throw nameTaken
      return listOf([], true)
    }

    await expect(
      organizeSource(gatewayOf(run)).tags.create("Law")
    ).rejects.toEqual(nameTaken)
  })
})
