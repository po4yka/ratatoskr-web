import { useEffect, useState } from "react"
import {
  progressForScroll,
  readProgress,
  resumeScrollTop,
  writeProgress,
} from "./reader-progress"

function geometry() {
  return {
    scrollHeight: document.documentElement.scrollHeight,
    clientHeight: window.innerHeight,
  }
}

/**
 * How far the page is read. The ratio means nothing while a part of the text is
 * missing, so it is kept and offered only for a whole document.
 */
export function useReadingProgress(analysisId: string, isWhole: boolean) {
  const [progress, setProgress] = useState(0)
  // Of the last visit: the first scroll of this one writes over the storage.
  const [saved, setSaved] = useState(() => readProgress(analysisId))

  useEffect(() => {
    if (!isWhole) return undefined
    const update = () => {
      const value = progressForScroll(window.scrollY, geometry())
      setProgress(value)
      writeProgress(analysisId, value)
    }
    window.addEventListener("scroll", update, { passive: true })
    return () => window.removeEventListener("scroll", update)
  }, [analysisId, isWhole])

  return {
    progress,
    canResume: isWhole && saved !== null && saved > 0,
    resume() {
      window.scrollTo({
        top: resumeScrollTop(saved ?? 0, geometry()),
        behavior: "auto",
      })
      setSaved(null)
    },
  }
}
