import { describeServiceFailure } from "./service-failure"

/** One sentence for a failed read of the library. */
export const describeLibraryFailure = (failure: unknown, fallback: string) =>
  describeServiceFailure(failure, { service: "The library", fallback })
