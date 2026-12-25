import { describeServiceFailure } from "@/lib/service-failure"

/** One sentence for a failed read of the GitHub Catalog. */
export const describeGithubFailure = (failure: unknown, fallback: string) =>
  describeServiceFailure(failure, { service: "GitHub Catalog", fallback })
