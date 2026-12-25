import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router"
import { useGateway } from "@/api/gateway/context"
import { captureFile, problemOf } from "./file-upload"
import { describeUpload, endsTheKey, PROBLEMS } from "./file-words"

/** The upload of one chosen file: its progress, its failure and its key. */
export function useFileCapture() {
  const gateway = useGateway()
  const navigate = useNavigate()
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  /** The bytes that arrived, or null when nothing is sent. */
  const [sent, setSent] = useState<number | null>(null)
  const [stopped, setStopped] = useState(false)
  const key = useRef<string | null>(null)
  const running = useRef<AbortController | null>(null)
  /** The last request is on its way, so a stop would come too late. */
  const isEnding = useRef(false)

  // A page that goes away sends no end, so it starts no capture.
  useEffect(() => () => running.current?.abort(), [])

  function choose(chosen: File | null) {
    key.current = null
    setFile(chosen)
    setError(null)
    setStopped(false)
  }

  async function send(chosen: File, { signal }: AbortController) {
    key.current ??= crypto.randomUUID()
    try {
      const operation = await captureFile(gateway, {
        file: chosen,
        idempotencyKey: key.current,
        signal,
        onSent(bytes) {
          isEnding.current = bytes === chosen.size
          setSent(bytes)
        },
      })
      if (!signal.aborted) navigate(`/operations/${operation}`)
    } catch (failure) {
      if (signal.aborted) return
      if (endsTheKey(failure)) key.current = null
      setError(describeUpload(failure))
    }
  }

  async function submit() {
    if (file === null || running.current !== null) return
    const controller = new AbortController()
    running.current = controller
    isEnding.current = false
    setError(null)
    setStopped(false)
    const problem = await problemOf(file)
    if (problem !== null) setError(PROBLEMS[problem])
    else if (!controller.signal.aborted) {
      setSent(0)
      await send(file, controller)
    }
    // A stop has already made room for the next try.
    if (running.current !== controller) return
    running.current = null
    setSent(null)
  }

  function stop() {
    if (isEnding.current) return
    running.current?.abort()
    running.current = null
    setSent(null)
    setStopped(true)
  }

  return { size: file?.size ?? 0, error, sent, stopped, choose, submit, stop }
}
