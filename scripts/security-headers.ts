import { readFileSync } from "node:fs"
import path from "node:path"

const FILE = path.resolve(
  import.meta.dirname,
  "../deploy/nginx/security-headers.conf"
)
const LINE = /^add_header ([A-Za-z-]+) "([^"$\\]+)" always;$/

/**
 * The headers of the static pages. nginx includes the same file unchanged, so
 * a line that is not one plain header for every answer is an error here.
 */
export function parseSecurityHeaders(text: string): Record<string, string> {
  const headers: Record<string, string> = {}
  for (const line of text.split("\n").filter((entry) => entry !== "")) {
    const [, name, value] = LINE.exec(line) ?? []
    if (name === undefined || value === undefined)
      throw new Error(`Not an add_header line with "always": ${line}`)
    if (name in headers) throw new Error(`${name} is there twice.`)
    headers[name] = value
  }
  return headers
}

export const securityHeaders = () =>
  parseSecurityHeaders(readFileSync(FILE, "utf8"))
