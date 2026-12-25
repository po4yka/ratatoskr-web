const inMib = (bytes: number) => (bytes / 1024 / 1024).toFixed(1)

/** How much of a file is sent. */
export function UploadProgress({
  sent,
  size,
}: {
  readonly sent: number
  readonly size: number
}) {
  return (
    <div className="mt-4 flex flex-col gap-1">
      <progress
        aria-label="Part of the file that is sent"
        className="h-2 w-full accent-primary"
        max={size}
        value={sent}
      />
      <p className="text-caption text-muted-foreground">
        {sent < size
          ? `${inMib(sent)} of ${inMib(size)} MiB sent`
          : "The file is sent. The server checks it."}
      </p>
    </div>
  )
}
