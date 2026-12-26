import { fireEvent, screen } from "@testing-library/react"

/** Opens a menu of the navigation, and answers one of its entries. */
export async function menuEntry(menu: string, entry: string) {
  // jsdom does not turn a key into the click of a button.
  fireEvent.click(await screen.findByRole("button", { name: menu }), {
    detail: 0,
  })
  return screen.findByRole("menuitem", { name: entry })
}
