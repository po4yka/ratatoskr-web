/** The address when it is one of the web, or null. No other scheme is a link. */
export function webAddress(address: string | null | undefined): string | null {
  const url = URL.canParse(address ?? "") ? new URL(address ?? "") : null
  return url?.protocol === "https:" || url?.protocol === "http:"
    ? url.href
    : null
}
