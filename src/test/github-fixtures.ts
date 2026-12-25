import type { components } from "@/api/generated/schema"
import { renderLibrary, type Answers } from "./library-fixtures"
import accountExample from "./platform-examples/github/account.json"
import listsExample from "./platform-examples/github/lists.json"
import repositoriesExample from "./platform-examples/github/repositories.json"

type Schemas = components["schemas"]

// The answers that Platform keeps as examples of the service.
export const account: Schemas["GithubAccount"] = accountExample
export const lists: Schemas["GithubListPage"] = listsExample
export const repositories: Schemas["GithubRepositoryPage"] = repositoriesExample
export const [repository, unread] = repositories.items

export const github = {
  account: "GET /v1/gh/account",
  lists: "GET /v1/gh/lists",
  repositories: "GET /v1/gh/repositories",
  repository: `GET /v1/gh/repositories/${repository.id}`,
  analysis: `GET /v1/library/sources/repository/${repository.source_id}/analysis`,
}

export const capabilitiesWith = (...services: string[]) => ({
  capabilities: ["library.search"],
  services: services.map((service) => ({
    service,
    document: null,
    stale: false,
  })),
})

/** Mount the application in a deployment that has the GitHub Catalog. */
export const renderGithub = (path: string, answers: Answers = {}) =>
  renderLibrary(path, {
    "GET /v1/capabilities": () => capabilitiesWith("github"),
    [github.account]: () => account,
    [github.lists]: () => lists,
    [github.repositories]: () => ({ ...repositories, next_cursor: null }),
    [github.repository]: () => repository,
    ...answers,
  })
