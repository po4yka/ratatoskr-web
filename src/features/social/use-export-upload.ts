import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router"
import { useGateway } from "@/api/gateway/context"
import { problemOf, sendExport } from "./export-upload"
import { describeExport, PROBLEMS, type ExportProblem } from "./export-words"
import type { ExportProvider } from "./social-source"

/** The page of an import, which leads back to its provider. */
export const importPath = (operation: string, { id }: ExportProvider) =>
  `/operations/${encodeURIComponent(operation)}?provider=${id}`

/** The upload of one chosen export: its progress, its failure and its stop. */
export function useExportUpload(provider: ExportProvider) {
  const gateway = useGateway()
  const navigate = useNavigate()
  const [file, setFile] = useState<File | null>(null)
  const [problem, setProblem] = useState<ExportProblem | null>(null)
  /** The bytes read for the digest, or null when it is not being made. */
  const [read, setRead] = useState<number | null>(null)
  /** The bytes that arrived, or null when nothing is sent. */
  const [sent, setSent] = useState<number | null>(null)
  const [stopped, setStopped] = useState(false)
  const attempt = useRef(1)
  const running = useRef<AbortController | null>(null)
  /** The last request is on its way, so a stop would come too late. */
  const isEnding = useRef(false)

  // A page that goes away sends no end, so it starts no import.
  useEffect(() => () => running.current?.abort(), [])

  function clear() {
    setRead(null)
    setSent(null)
  }

  function choose(chosen: File | null) {
    attempt.current = 1
    setFile(chosen)
    setProblem(null)
    setStopped(false)
  }

  async function send(chosen: File, { signal }: AbortController) {
    try {
      const operation = await sendExport(gateway, {
        provider,
        file: chosen,
        attempt: attempt.current,
        signal,
        onRead: setRead,
        onSent(bytes) {
          setRead(null)
          isEnding.current = bytes === chosen.size
          setSent(bytes)
        },
      })
      if (!signal.aborted) navigate(importPath(operation, provider))
    } catch (failure) {
      if (!signal.aborted) setProblem(describeExport(failure, provider))
    }
  }

  async function submit() {
    if (file === null || running.current !== null) return
    const controller = new AbortController()
    running.current = controller
    isEnding.current = false
    setProblem(null)
    setStopped(false)
    const wrong = await problemOf(file)
    if (wrong !== null)
      setProblem({ text: PROBLEMS[wrong], operation: null, hasEnded: false })
    else if (!controller.signal.aborted) {
      setRead(0)
      setSent(0)
      await send(file, controller)
    }
    // A stop has already made room for the next try.
    if (running.current !== controller) return
    running.current = null
    clear()
  }

  function stop() {
    if (isEnding.current) return
    running.current?.abort()
    running.current = null
    clear()
    setStopped(true)
  }

  return {
    size: file?.size ?? 0,
    problem,
    read,
    sent,
    stopped,
    choose,
    submit,
    stop,
    submitAnew() {
      attempt.current += 1
      return submit()
    },
  }
}
