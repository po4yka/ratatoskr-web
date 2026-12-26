/** A later release can add a limit or a purpose. It is shown with its own name. */
const LIMITS = new Map([
  ["new_work", "New work"],
  ["archive_work", "Archive work"],
  ["embeddings", "Vectors for the search"],
])
const PURPOSES = new Map([
  ["inference", "Analysis"],
  ["question", "Questions"],
  ["archive", "Archive"],
  ["embeddings", "Vectors"],
])

export const limitWord = (limit: string) => LIMITS.get(limit) ?? limit
export const purposeWord = (purpose: string) => PURPOSES.get(purpose) ?? purpose

const MICRO = 1_000_000
const SMALLEST = 100
const dollars = (
  minimumFractionDigits: number,
  maximumFractionDigits: number
) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits,
    maximumFractionDigits,
  })
const CENTS = dollars(2, 2)
const FINE = dollars(2, 4)
const COLUMN = dollars(4, 4)

/** Micro US dollars as dollars. A cost that is not zero never looks like zero. */
export function money(micro: number, small = FINE): string {
  if (micro > 0 && micro < SMALLEST) return "under $0.0001"
  return (micro < MICRO ? small : CENTS).format(micro / MICRO)
}

/** The same for a column, where the digits stand under each other. */
export const columnMoney = (micro: number) => money(micro, COLUMN)
