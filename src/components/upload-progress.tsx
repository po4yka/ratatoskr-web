const inMib = (bytes: number) => (bytes / 1024 / 1024).toFixed(1)

function sentText(sent: number, size: number) {
  return sent < size
    ? `${inMib(sent)} of ${inMib(size)} MiB sent`
    : "The file is sent. The server checks it."
}

/** How much of a file is read for its digest, and then how much is sent. */
export function UploadProgress({
  read = null,
  sent,
  size,
}: {
  /** Null when the digest is there. Nothing is sent before that. */
  readonly read?: number | null
  readonly sent: number
  readonly size: number
}) {
  const isReading = read !== null
  return (
    <div className="mt-4 flex flex-col gap-1">
      <progress
        aria-label={`Part of the file that is ${isReading ? "read" : "sent"}`}
        className="h-2 w-full accent-primary"
        max={size}
        value={isReading ? read : sent}
      />
      <p className="text-caption text-muted-foreground">
        {isReading
          ? `${inMib(read)} of ${inMib(size)} MiB read`
          : sentText(sent, size)}
      </p>
    </div>
  )
}
