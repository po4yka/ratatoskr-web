import { useSearchParams } from "react-router"

/** The page of a list, from 1, as `page` in the address. */
export function usePageNumber() {
  const [parameters, setParameters] = useSearchParams()
  const asked = Number(parameters.get("page"))
  return {
    page: Number.isSafeInteger(asked) && asked > 0 ? asked : 1,
    setPage: (page: number) =>
      setParameters(page > 1 ? { page: String(page) } : {}),
  }
}
