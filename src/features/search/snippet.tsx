/**
 * The excerpt of a result. The server puts `<b>` around each word that matched,
 * also in another form of the word. All other markup is text of the source, and
 * so is everything between the marks.
 */
export function Snippet({ text }: { readonly text: string }) {
  // Every second piece is a mark, and it tells about the text after it.
  const pieces = text.split(/(<\/?b>)/)
  return (
    <p className="text-body break-words text-muted-foreground">
      {pieces.map((piece, index) => {
        if (index % 2 === 1) return null
        return pieces[index - 1] === "<b>" ? (
          <mark
            className="rounded-sm bg-muted px-0.5 font-medium text-foreground"
            key={index}
          >
            {piece}
          </mark>
        ) : (
          <span key={index}>{piece}</span>
        )
      })}
    </p>
  )
}
