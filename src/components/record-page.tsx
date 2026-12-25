import type { ReactNode } from "react"
import { Link } from "react-router"
import { Problem } from "@/components/problem"
import { isInvalid, isNotFound } from "@/lib/request-failure"
import type { useList } from "@/lib/use-list"

/** The server refuses an id that is not one with `400`, an unknown one with `404`. */
const isMissing = (failure: unknown) =>
  isNotFound(failure) || isInvalid(failure)

function State<Value>({
  record: { failure, hasFailed, pending, refresh },
  noun,
  missing,
  describe,
}: {
  readonly record: ReturnType<typeof useList<Value>>
  readonly noun: string
  readonly missing: string
  readonly describe: (failure: unknown, fallback: string) => string
}) {
  if (pending) return <p role="status">{`Loading the ${noun}`}</p>
  if (isMissing(failure)) return <p className="text-body">{missing}</p>
  return hasFailed ? (
    <Problem onRetry={refresh}>
      {describe(failure, `The ${noun} could not load.`)}
    </Problem>
  ) : null
}

/** The page of one record, with its states and one heading for all of them. */
export function RecordPage<Value>({
  record,
  noun,
  titleOf,
  languageOf,
  back,
  missing,
  describe,
  children,
}: {
  readonly record: ReturnType<typeof useList<Value>>
  /** What the record is, in the singular. */
  readonly noun: string
  readonly titleOf: (value: Value) => string
  /** The language of the title when it is not the one of the page. */
  readonly languageOf?: (value: Value) => string | undefined
  readonly back: { readonly to: string; readonly label: string }
  /** Why there can be no such record. */
  readonly missing: string
  readonly describe: (failure: unknown, fallback: string) => string
  readonly children: (value: Value) => ReactNode
}) {
  const { value, failure } = record
  const noTitle = isMissing(failure)
    ? `No such ${noun}`
    : noun.charAt(0).toUpperCase() + noun.slice(1)
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <Link
        className="inline-flex min-h-7 items-center self-start text-body underline underline-offset-4"
        to={back.to}
      >
        {back.label}
      </Link>
      {/* The heading has the focus since the navigation, so it stays. */}
      <h1
        className="text-heading-sm font-semibold break-words"
        lang={value === null ? undefined : languageOf?.(value)}
      >
        {value === null ? noTitle : titleOf(value)}
      </h1>
      <State
        describe={describe}
        missing={missing}
        noun={noun}
        record={record}
      />
      {value === null ? null : children(value)}
    </section>
  )
}
