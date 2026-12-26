/** The kinds of the sources in the library. A later kind keeps its own name. */
const FAMILIES = new Map([
  ["article", "Article"],
  ["repository", "Repository"],
  ["social", "Social post"],
  ["ai_archive_conversation", "Archived conversation"],
  ["ai_archive_project", "Archived project"],
  ["note", "Note"],
])

export const familyWord = (family: string): string =>
  FAMILIES.get(family) ?? family
