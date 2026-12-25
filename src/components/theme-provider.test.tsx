import { fireEvent, render, waitFor } from "@testing-library/react"
import { beforeEach, expect, it } from "vitest"
import { ThemeProvider } from "@/components/theme-provider"

const root = document.documentElement

beforeEach(() => localStorage.clear())

// The Content Security Policy of a deployment refuses an element for styles.
it("stops transitions while the theme changes, without a style element", async () => {
  const styles = document.querySelectorAll("style").length
  render(<ThemeProvider defaultTheme="light">{null}</ThemeProvider>)
  await waitFor(() => expect(root).not.toHaveAttribute("data-theme-changes"))

  fireEvent.keyDown(window, { key: "d" })
  expect(root).toHaveClass("dark")
  expect(root).toHaveAttribute("data-theme-changes")
  expect(document.querySelectorAll("style")).toHaveLength(styles)

  await waitFor(() => expect(root).not.toHaveAttribute("data-theme-changes"))
})
