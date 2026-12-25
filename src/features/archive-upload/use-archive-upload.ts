import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router"
import { useGateway } from "@/api/gateway/context"
import { problemOf, sendArchive } from "./send-archive"
import { importPath, type UploadTarget } from "./upload-target"
import { describeUpload, problemsOf, type UploadProblem } from "./upload-words"

/** The upload of one chosen archive: its progress, its failure and its stop. */
export function useArchiveUpload(target: UploadTarget) {
  const gateway = useGateway()
  const navigate = useNavigate()
  const [file, setFile] = useState<File | null>(null)
  const [problem, setProblem] = useState<UploadProblem | null>(null)
  /** The bytes read for the digest, or null when it is not being made. */
  const [read, setRead] = useState<number | null>(null)
  /** The bytes that arrived, or null when nothing is sent. */
  const [sent, setSent] = useState<number | null>(null)
  /** The seconds that the server asked to wait, or null. */
  const [wait, setWait] = useState<number | null>(null)
  const [stopped, setStopped] = useState(false)
  const attempt = useRef(1)
  const running = useRef<AbortController | null>(null)
  /** The last request is on its way, so a stop would come too late. */
  const isEnding = useRef(false)
  const isWaiting = useRef(false)

  // A page that goes away sends no end, so it starts no import.
  useEffect(() => () => running.current?.abort(), [])

  function clear() {
    setRead(null)
    setSent(null)
    setWait(null)
  }

  function choose(chosen: File | null) {
    attempt.current = 1
    setFile(chosen)
    setProblem(null)
    setStopped(false)
  }

  async function send(chosen: File, { signal }: AbortController) {
    try {
      const operation = await sendArchive(gateway, {
        target,
        file: chosen,
        attempt: attempt.current,
        signal,
        onRead: setRead,
        onWait(seconds) {
          // A request that was refused has started nothing, so a stop helps.
          isWaiting.current = seconds !== null
          // The wait of an upload that was stopped ends too, and is not shown.
          if (!signal.aborted) setWait(seconds)
        },
        onSent(bytes) {
          setRead(null)
          isEnding.current = bytes === chosen.size
          setSent(bytes)
        },
      })
      if (!signal.aborted) navigate(importPath(operation, target))
    } catch (failure) {
      if (!signal.aborted) setProblem(describeUpload(failure, target))
    }
  }

  async function submit() {
    if (file === null || running.current !== null) return
    const controller = new AbortController()
    running.current = controller
    isEnding.current = false
    isWaiting.current = false
    setProblem(null)
    setStopped(false)
    const wrong = await problemOf(file, target)
    if (wrong !== null)
      setProblem({
        text: problemsOf(target)[wrong],
        operation: null,
        hasEnded: false,
      })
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
    if (isEnding.current && !isWaiting.current) return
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
    wait,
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
