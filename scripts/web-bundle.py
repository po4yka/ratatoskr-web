#!/usr/bin/env python3
"""The release archive of the static client.

  web-bundle.py pack <dist> <out>     writes web-bundle.tar.gz and SHA256SUMS
  web-bundle.py check <archive>

`pack` runs the check on what it wrote, and writes SHA256SUMS only after it.
docs/specs/release-bundle.md says what the archive holds.
"""

import gzip
import hashlib
import pathlib
import subprocess
import sys
import tarfile
from html.parser import HTMLParser

ARCHIVE = "web-bundle.tar.gz"
PAGE = "index.html"


class References(HTMLParser):
    """What the page loads: scripts, styles, icons and pictures."""

    def __init__(self):
        super().__init__()
        self.scripts, self.all = [], []

    def handle_starttag(self, tag, attributes):
        values = dict(attributes)
        reference = values.get("href" if tag == "link" else "src")
        if reference is None:
            return
        self.all.append(reference)
        if tag == "script":
            self.scripts.append(reference)


def commit_time():
    log = ["git", "log", "-1", "--format=%ct"]
    return int(subprocess.run(log, check=True, capture_output=True).stdout)


def pack(dist, archive):
    # nginx makes the ETag from the time and the size of a file. The size of the
    # page stays when only the hashes in it change, so the time has to differ
    # between two releases, or a browser keeps the old page.
    time = commit_time()

    def normalized(member):
        member.uid = member.gid = 0
        member.uname = member.gname = ""
        member.mode = 0o755 if member.isdir() else 0o644
        member.mtime = time
        return member

    # No name and no time in the gzip header, so one build has one digest.
    with open(archive, "wb") as raw, gzip.GzipFile(
        filename="", fileobj=raw, mode="wb", mtime=0
    ) as zipped, tarfile.open(
        fileobj=zipped, mode="w", format=tarfile.PAX_FORMAT
    ) as tar:
        for path in sorted(dist.rglob("*")):
            # A link goes in as a link, and the check refuses it.
            tar.add(
                path,
                arcname=path.relative_to(dist).as_posix(),
                recursive=False,
                filter=normalized,
            )


def entry_problems(member):
    parts = pathlib.PurePosixPath(member.name).parts
    if member.name.startswith("/") or ".." in parts:
        yield "a path outside the bundle"
    if not (member.isreg() or member.isdir()):
        yield "neither a file nor a folder"
    if member.name.endswith(".map"):
        yield "a source map"
    if member.mtime == 0:
        yield "no time"
    if member.mode != (0o755 if member.isdir() else 0o644) or (
        member.uid,
        member.gid,
    ) != (0, 0):
        yield f"mode {member.mode:o}, owner {member.uid}:{member.gid}"


def page_problems(page, files):
    references = References()
    references.feed(page)
    if not references.scripts:
        yield f"{PAGE} names no script"
    for reference in references.all:
        # `//host/file` is another host, not a file of the bundle.
        is_local = reference.startswith("/") and not reference.startswith("//")
        if not is_local or reference[1:] not in files:
            name = reference[1:] if is_local else reference
            yield f"{PAGE} names {name}, which is not in the bundle"


def check(archive):
    with tarfile.open(archive, "r:gz") as tar:
        members = tar.getmembers()
        problems = [
            f"{member.name}: {problem}"
            for member in members
            for problem in entry_problems(member)
        ]
        names = [member.name for member in members]
        if names != sorted(set(names), key=lambda name: name.split("/")):
            problems.append("the entries are not sorted, or one is there twice")
        files = {member.name for member in members if member.isreg()}
        if PAGE in files:
            page = tar.extractfile(PAGE).read().decode()
            problems.extend(page_problems(page, files))
        else:
            problems.append(f"{PAGE} is not in the bundle")
    return problems


def main(command, source, out=None):
    archive = pathlib.Path(source)
    if command == "pack":
        folder = pathlib.Path(out)
        folder.mkdir(parents=True, exist_ok=True)
        archive = folder / ARCHIVE
        (folder / "SHA256SUMS").unlink(missing_ok=True)
        pack(pathlib.Path(source), archive)
    problems = check(archive)
    for problem in problems:
        print(f"::error::{problem}", file=sys.stderr)
    if problems:
        return 1
    if command == "pack":
        digest = hashlib.sha256(archive.read_bytes()).hexdigest()
        (archive.parent / "SHA256SUMS").write_text(f"{digest}  {ARCHIVE}\n")
        print(f"{digest}  {ARCHIVE}")
    return 0


if __name__ == "__main__":
    arguments = sys.argv[1:]
    if [arguments[:1], len(arguments)] not in ([["pack"], 3], [["check"], 2]):
        sys.exit(__doc__)
    sys.exit(main(*arguments))
