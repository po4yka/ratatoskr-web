import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, beforeEach, expect, it } from "vitest"

const SCRIPT = path.resolve(import.meta.dirname, "web-bundle.py")
const PAGE = `<!doctype html>
<link rel="icon" href="/favicon.svg" />
<script type="module" crossorigin src="/assets/index-1.js"></script>
<link rel="stylesheet" href="/assets/index-1.css" />`

let work: string
const inDist = (name: string) => path.join(work, "dist", name)
const run = (...args: string[]) =>
  spawnSync("python3", [SCRIPT, ...args], { encoding: "utf8" })
const pack = () => run("pack", path.join(work, "dist"), path.join(work, "out"))

beforeEach(() => {
  work = mkdtempSync(path.join(tmpdir(), "web-bundle-"))
  mkdirSync(inDist("assets"), { recursive: true })
  writeFileSync(inDist("index.html"), PAGE)
  writeFileSync(inDist("favicon.svg"), "<svg/>")
  writeFileSync(inDist("assets/index-1.js"), "1")
  writeFileSync(inDist("assets/index-1.css"), "a{}")
})
afterEach(() => rmSync(work, { recursive: true, force: true }))

/** What another reader of the format finds in the archive. */
function entries(): string[] {
  const { stdout } = spawnSync(
    "python3",
    [
      "-c",
      `import sys, tarfile
for m in tarfile.open(sys.argv[1]): print(m.name, m.type.decode(), oct(m.mode), m.uid, m.gid)`,
      path.join(work, "out/web-bundle.tar.gz"),
    ],
    { encoding: "utf8" }
  )
  return stdout.trim().split("\n")
}

it("packs the build at the root, sorted, with fixed modes and owner", () => {
  chmodSync(inDist("favicon.svg"), 0o700)
  expect(pack()).toMatchObject({ status: 0, stderr: "" })
  expect(entries()).toEqual([
    "assets 5 0o755 0 0",
    "assets/index-1.css 0 0o644 0 0",
    "assets/index-1.js 0 0o644 0 0",
    "favicon.svg 0 0o644 0 0",
    "index.html 0 0o644 0 0",
  ])
})

// nginx makes the ETag from the time and the size, and the size of `index.html`
// stays when only the hashes in it change.
it("gives each entry the time of the commit", () => {
  pack()
  const { stdout: commit } = spawnSync("git", ["log", "-1", "--format=%ct"], {
    encoding: "utf8",
  })
  const { stdout: times } = spawnSync(
    "python3",
    [
      "-c",
      "import sys, tarfile; print({m.mtime for m in tarfile.open(sys.argv[1])})",
      path.join(work, "out/web-bundle.tar.gz"),
    ],
    { encoding: "utf8" }
  )
  expect(times.trim()).toBe(`{${commit.trim()}}`)
})

it("writes the sum of the archive next to it, and the same bytes again", () => {
  pack()
  const archive = readFileSync(path.join(work, "out/web-bundle.tar.gz"))
  const sum = createHash("sha256").update(archive).digest("hex")
  expect(readFileSync(path.join(work, "out/SHA256SUMS"), "utf8")).toBe(
    `${sum}  web-bundle.tar.gz\n`
  )
  expect(readdirSync(path.join(work, "out")).sort()).toEqual([
    "SHA256SUMS",
    "web-bundle.tar.gz",
  ])
  pack()
  expect(
    readFileSync(path.join(work, "out/web-bundle.tar.gz")).equals(archive)
  ).toBe(true)
})

it.each([
  [
    "without an asset that the page names",
    () => rmSync(inDist("assets/index-1.js")),
    "index.html names assets/index-1.js, which is not in the bundle",
  ],
  [
    "with a link",
    () => symlinkSync("/etc/passwd", inDist("assets/passwd")),
    "assets/passwd: neither a file nor a folder",
  ],
  [
    "with a link to a folder",
    () => symlinkSync("/etc", inDist("etc")),
    "etc: neither a file nor a folder",
  ],
  [
    "with a source map",
    () => writeFileSync(inDist("assets/index-1.js.map"), "{}"),
    "assets/index-1.js.map: a source map",
  ],
  [
    "without the page",
    () => rmSync(inDist("index.html")),
    "index.html is not in the bundle",
  ],
  [
    "whose page names no script",
    () => writeFileSync(inDist("index.html"), "<p>Empty</p>"),
    "index.html names no script",
  ],
  [
    "whose page loads something from another host",
    () =>
      writeFileSync(
        inDist("index.html"),
        `${PAGE}<script src="//cdn.example/a.js"></script>`
      ),
    "index.html names //cdn.example/a.js, which is not in the bundle",
  ],
])("refuses a bundle %s", (...[, breakIt, message]) => {
  breakIt()
  const { status, stderr } = pack()
  expect(stderr).toContain(message)
  expect(status).toBe(1)
  expect(readdirSync(path.join(work, "out"))).not.toContain("SHA256SUMS")
})

it("refuses an archive that another tool wrote with a path outside", () => {
  pack()
  const archive = path.join(work, "out/web-bundle.tar.gz")
  spawnSync("python3", [
    "-c",
    `import io, sys, tarfile
with tarfile.open(sys.argv[1], "w:gz") as t:
    m = tarfile.TarInfo("../evil"); m.mode = 0o4755; m.uid = 7; t.addfile(m, io.BytesIO())`,
    archive,
  ])
  const { status, stderr } = run("check", archive)
  expect(status).toBe(1)
  expect(stderr).toContain("../evil: a path outside the bundle")
  expect(stderr).toContain("../evil: mode 4755, owner 7:0")
  expect(stderr).toContain("../evil: no time")
})
