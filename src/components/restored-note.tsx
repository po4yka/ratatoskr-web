/** Says why an editor opens with a text that the server does not have. */
export function RestoredNote() {
  return (
    <p className="text-body" role="status">
      Your session ended before this text was saved. It is still only in this
      tab. Check it, then save it.
    </p>
  )
}
