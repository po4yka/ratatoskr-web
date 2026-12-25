import type { GithubRepository } from "./github-source"

/** GitHub gives no name for some repositories, and the number stays. */
export const nameOf = ({
  full_name,
  github_repository_numeric_id: number,
}: GithubRepository) => full_name ?? `Repository ${number}`

/** The relations of the user, and nothing about what GitHub says. */
export function relationOf({ starred, tracked }: GithubRepository): string {
  if (starred) return tracked ? "Starred, tracked" : "Starred"
  return tracked ? "Tracked" : "Only in a star list"
}
