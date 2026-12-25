import type { Gateway } from "@/api/gateway/client"
import type { components } from "@/api/generated/schema"
import type { CursorPage } from "@/lib/cursor-page"

type Schemas = components["schemas"]
export type ChannelSubscription = Schemas["ChannelDigestSubscriptionView"]
export type DigestSummary = Schemas["ChannelDigestResultSummary"]
export type Digest = Schemas["ChannelDigestResultView"]
export type Recap = Schemas["ChannelDigestRecapDocument"]
export type CitedSource = Schemas["ChannelDigestCitedSource"]
export type DigestLanguage = Schemas["OutputLanguage"]
type DesiredState = Schemas["SubscriptionDesiredState"]

const API = "/v1/channel-digests"
/** The most that the server gives at once. */
const PAGE_SIZE = "100"

/** A body has to come with these answers. */
async function answered<Value>(
  answer: Promise<Value | undefined>
): Promise<Value> {
  const value = await answer
  if (value === undefined) throw { kind: "terminal", status: 502 }
  return value
}

export function digestsSource(gateway: Gateway) {
  const list = <Page>(
    path: string,
    { cursor, signal }: { cursor: string | null; signal: AbortSignal }
  ) =>
    answered(
      gateway.request<Page>({
        path: `${API}/${path}`,
        query: {
          page_size: PAGE_SIZE,
          ...(cursor === null ? {} : { cursor }),
        },
        signal,
      })
    )
  /** Resolves with the operation that does the work. */
  const command = async ({
    method,
    path,
    body,
    key,
  }: {
    readonly method: "PUT" | "POST"
    readonly path: string
    readonly body: object
    readonly key: string
  }) => {
    const { operation_id } = await answered(
      gateway.request<Schemas["ChannelDigestAccepted"]>({
        path: `${API}/${path}`,
        method,
        body,
        headers: { "Idempotency-Key": key },
      })
    )
    return operation_id
  }

  return {
    async subscriptions(
      cursor: string | null,
      signal: AbortSignal
    ): Promise<CursorPage<ChannelSubscription>> {
      const { subscriptions, next_cursor } = await list<
        Schemas["ChannelDigestSubscriptionPage"]
      >("subscriptions", { cursor, signal })
      return { items: subscriptions, next_cursor }
    },
    async results(
      cursor: string | null,
      signal: AbortSignal
    ): Promise<CursorPage<DigestSummary>> {
      const { results, next_cursor } = await list<
        Schemas["ChannelDigestResultPage"]
      >("results", { cursor, signal })
      return { items: results, next_cursor }
    },
    result: (id: string, signal: AbortSignal) =>
      answered(
        gateway.request<Digest>({
          path: `${API}/results/${encodeURIComponent(id)}`,
          signal,
        })
      ),
    set({
      name,
      state,
      key,
    }: {
      readonly name: string
      readonly state: DesiredState
      readonly key: string
    }) {
      const body: Schemas["SetSubscription"] = { desired_state: state }
      const path = `subscriptions/${encodeURIComponent(name)}`
      return command({ method: "PUT", path, body, key })
    },
    run(language: DigestLanguage, key: string) {
      const body: Schemas["RequestRun"] = { output_language: language }
      return command({ method: "POST", path: "runs", body, key })
    },
  }
}
