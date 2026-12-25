import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { renderGithub } from "@/test/github-fixtures"

describe("the connections", () => {
  it("shows the account that a route reports, and promises nothing else", async () => {
    renderGithub("/connections")

    expect(await screen.findByText("octo-reader")).toBeInTheDocument()
    expect(
      screen.getByText(/no route tells the state of X, Instagram and Threads/i)
    ).toBeInTheDocument()
    expect(screen.queryByText(/oauth|fixture/i)).toBeNull()
    expect(
      screen.queryByRole("button", { name: /connect|disconnect/i })
    ).toBeNull()
  })
})
