import { useCallback, type ReactNode } from "react"
import { Card } from "@/components/card"
import { Fact, Facts } from "@/components/facts"
import { RecordPage } from "@/components/record-page"
import { When } from "@/features/sessions/site-session-group"
import { useList } from "@/lib/use-list"
import { Citations } from "./citations"
import {
  describeDigestsFailure,
  digestTitle,
  originText,
  outcomeText,
  warningText,
} from "./digest-words"
import type { CitedSource, Digest, Recap } from "./digests-source"
import { useDigestsSource } from "./use-digests-source"

const counted = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`

function About({ digest }: { readonly digest: Digest }) {
  const coverage = digest.recap?.coverage
  return (
    <Card title="About this digest">
      <Facts>
        <Fact name="Result">{outcomeText(digest)}</Fact>
        <Fact name="Origin">{originText(digest)}</Fact>
        <Fact name="Posts from">
          <When none="Not known" value={digest.window.start_at} />
        </Fact>
        <Fact name="Posts before">
          <When none="Not known" value={digest.window.end_at} />
        </Fact>
        <Fact name="Made">
          <When none="Not known" value={digest.created_at} />
        </Fact>
        {coverage === undefined ? null : (
          <Fact name="Based on">
            {`${coverage.included_count} of ${counted(coverage.selected_count, "post")}, ${counted(coverage.channel_count, "channel")}`}
          </Fact>
        )}
      </Facts>
    </Card>
  )
}

function Warnings({ warnings }: { readonly warnings: readonly string[] }) {
  if (warnings.length === 0) return null
  return (
    <Card title="Keep in mind">
      <ul className="flex list-disc flex-col gap-2 pl-5 text-body">
        {warnings.map((warning) => (
          <li key={warning}>{warningText(warning)}</li>
        ))}
      </ul>
    </Card>
  )
}

/** A topic or a post, with what it rests on. */
function Part({
  title,
  language,
  summary,
  children,
}: {
  readonly title: string
  readonly language: string
  readonly summary: string
  readonly children: ReactNode
}) {
  return (
    <li className="flex min-w-0 flex-col gap-2 border-t border-border pt-4 first:border-t-0 first:pt-0">
      <h3 className="text-body font-semibold break-words" lang={language}>
        {title}
      </h3>
      <p className="text-body break-words whitespace-pre-line" lang={language}>
        {summary}
      </p>
      {children}
    </li>
  )
}

/** The texts are made from public posts, so they are shown as text only. */
function RecapText({
  recap: { output_language: language, overview, topics, notable_items },
  sources,
}: {
  readonly recap: Recap
  readonly sources: readonly CitedSource[]
}) {
  return (
    <>
      <Card title="Overview">
        <p
          className="text-body break-words whitespace-pre-line"
          lang={language}
        >
          {overview}
        </p>
      </Card>
      <Card title="Topics">
        <ul className="flex flex-col gap-4">
          {topics.map(({ label, summary, citations }, index) => (
            <Part
              key={index}
              language={language}
              summary={summary}
              title={label}
            >
              <Citations citations={citations} sources={sources} />
            </Part>
          ))}
        </ul>
      </Card>
      {notable_items.length === 0 ? null : (
        <Card title="Notable posts">
          <ul className="flex flex-col gap-4">
            {notable_items.map(({ title, summary, citations }, index) => (
              <Part
                key={index}
                language={language}
                summary={summary}
                title={title}
              >
                <Citations citations={citations} sources={sources} />
              </Part>
            ))}
          </ul>
        </Card>
      )}
    </>
  )
}

/** `/digests/:resultId`: the text of one digest, with its sources. */
export function DigestPage({ id }: { readonly id: string }) {
  const source = useDigestsSource()
  const record = useList(
    useCallback(
      (signal: AbortSignal) => source.result(id, signal),
      [source, id]
    )
  )
  return (
    <RecordPage
      back={{ to: "/digests", label: "All channel digests" }}
      describe={describeDigestsFailure}
      languageOf={({ recap }) => recap?.output_language}
      missing="There is no such digest, or it is not one of yours."
      noun="digest"
      record={record}
      titleOf={(digest) => digest.recap?.headline ?? digestTitle(digest)}
    >
      {(digest) => (
        <>
          <About digest={digest} />
          <Warnings warnings={digest.recap?.warnings ?? []} />
          {digest.recap == null ? (
            <p className="text-body">This digest has no text.</p>
          ) : (
            <RecapText recap={digest.recap} sources={digest.sources ?? []} />
          )}
        </>
      )}
    </RecordPage>
  )
}
