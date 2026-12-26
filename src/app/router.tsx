import { lazy, type ComponentType } from "react"
import { createBrowserRouter } from "react-router"
import { RedirectToLogin, RouteNotFound } from "@/app/gate-surfaces"
import FeatureRoute from "@/app/feature-route"
import { NAV_ENTRIES, PASSKEYS_ENTRY, type NavEntry } from "@/app/navigation"
import { Shell } from "@/components/shell/shell"
import LoginPage from "@/features/login/login-page"

/* eslint-disable max-lines -- The fixed lazy route registry is one audit-friendly route tree. */

/** A feature view's module shape: the default export is what renders. */
export interface FeatureModule {
  default: ComponentType
}

export type FeatureModuleLoader = () => Promise<FeatureModule>

/**
 * Test seam for route modules. Production never passes it, so every route
 * keeps its own dynamic import and Vite splits each into its own chunk.
 */
export interface RouteModules {
  search?: FeatureModuleLoader
  collections?: FeatureModuleLoader
  capture?: FeatureModuleLoader
  operations?: FeatureModuleLoader
  reader?: FeatureModuleLoader
  tags?: FeatureModuleLoader
  digests?: FeatureModuleLoader
  feeds?: FeatureModuleLoader
  questions?: FeatureModuleLoader
  github?: FeatureModuleLoader
  vault?: FeatureModuleLoader
  notes?: FeatureModuleLoader
  sites?: FeatureModuleLoader
  sessions?: FeatureModuleLoader
  devices?: FeatureModuleLoader
  passkeys?: FeatureModuleLoader
  x?: FeatureModuleLoader
  instagram?: FeatureModuleLoader
  threads?: FeatureModuleLoader
  chatgpt?: FeatureModuleLoader
  claude?: FeatureModuleLoader
  connections?: FeatureModuleLoader
  operationsAdmin?: FeatureModuleLoader
  operationAdminDetail?: FeatureModuleLoader
  schedulesAdmin?: FeatureModuleLoader
  auditAdmin?: FeatureModuleLoader
  modelUsageAdmin?: FeatureModuleLoader
}

/**
 * What a caller may override when building the router. Production passes
 * nothing; tests inject fixture modules and registries through the same
 * seams the real tree reads.
 */
export interface RouterSeams {
  routeModules?: RouteModules
  navEntries?: readonly NavEntry[]
}

const defaultSearch = () => import("@/features/search/search-page")
const defaultCollections = () =>
  import("@/features/collections/collections-page")
const defaultCapture = () => import("@/features/capture/capture-page")
const defaultOperations = () => import("@/features/operations/operation-page")
const defaultReader = () => import("@/features/reader/reader-page")
const defaultDigests = () => import("@/features/channel-digests/digests-page")
const defaultFeeds = () => import("@/features/feeds/feeds-page")
const defaultQuestions = () => import("@/features/questions/ask-page")
const defaultTags = () => import("@/features/tags/tags-page")
const defaultGithub = () => import("@/features/github/github-page")
const defaultVault = () => import("@/features/git-vault/vault-page")
const defaultNotes = () => import("@/features/notes/notes-page")
const defaultSites = () => import("@/features/sites/sites-page")
const defaultSessions = () => import("@/features/sessions/sessions-page")
const defaultDevices = () => import("@/features/devices/devices-page")
const defaultPasskeys = () => import("@/features/passkeys/passkeys-page")
const defaultX = () => import("@/features/social/x-page")
const defaultInstagram = () => import("@/features/social/instagram-page")
const defaultThreads = () => import("@/features/social/threads-page")
const defaultChatGpt = () => import("@/features/chatgpt/chatgpt-page")
const defaultClaude = () => import("@/features/claude/claude-page")
const defaultConnections = () =>
  import("@/features/connections/connections-page")
const defaultOperationsAdmin = () =>
  import("@/features/operations-admin/operations-page")
const defaultOperationAdminDetail = () =>
  import("@/features/operations-admin/operation-detail-page")
const defaultSchedulesAdmin = () =>
  import("@/features/operations-admin/schedules-page")
const defaultAuditAdmin = () => import("@/features/operations-admin/audit-page")
const defaultModelUsageAdmin = () =>
  import("@/features/operations-admin/model-usage-page")

// eslint-disable-next-line complexity -- this mirrors the fixed lazy-route registry.
function resolveRouteModules(seams: RouterSeams): Required<RouteModules> {
  return {
    search: seams.routeModules?.search ?? defaultSearch,
    collections: seams.routeModules?.collections ?? defaultCollections,
    capture: seams.routeModules?.capture ?? defaultCapture,
    operations: seams.routeModules?.operations ?? defaultOperations,
    reader: seams.routeModules?.reader ?? defaultReader,
    tags: seams.routeModules?.tags ?? defaultTags,
    digests: seams.routeModules?.digests ?? defaultDigests,
    feeds: seams.routeModules?.feeds ?? defaultFeeds,
    questions: seams.routeModules?.questions ?? defaultQuestions,
    github: seams.routeModules?.github ?? defaultGithub,
    vault: seams.routeModules?.vault ?? defaultVault,
    notes: seams.routeModules?.notes ?? defaultNotes,
    sites: seams.routeModules?.sites ?? defaultSites,
    sessions: seams.routeModules?.sessions ?? defaultSessions,
    devices: seams.routeModules?.devices ?? defaultDevices,
    passkeys: seams.routeModules?.passkeys ?? defaultPasskeys,
    x: seams.routeModules?.x ?? defaultX,
    instagram: seams.routeModules?.instagram ?? defaultInstagram,
    threads: seams.routeModules?.threads ?? defaultThreads,
    chatgpt: seams.routeModules?.chatgpt ?? defaultChatGpt,
    claude: seams.routeModules?.claude ?? defaultClaude,
    connections: seams.routeModules?.connections ?? defaultConnections,
    operationsAdmin:
      seams.routeModules?.operationsAdmin ?? defaultOperationsAdmin,
    operationAdminDetail:
      seams.routeModules?.operationAdminDetail ?? defaultOperationAdminDetail,
    schedulesAdmin: seams.routeModules?.schedulesAdmin ?? defaultSchedulesAdmin,
    auditAdmin: seams.routeModules?.auditAdmin ?? defaultAuditAdmin,
    modelUsageAdmin:
      seams.routeModules?.modelUsageAdmin ?? defaultModelUsageAdmin,
  }
}

/**
 * The route tree. `/login` is the one unauthenticated surface; everything
 * else renders inside the protected shell, and a visitor without a session
 * is redirected to `/login` carrying the URL they asked for. Feature routes
 * sit behind their registry entry's capability gate — the same wrapper for
 * clicked links and direct URLs — and load lazily inside their Suspense
 * region, so a slow chunk holds one pending region on cold entry while the
 * shell stays put.
 */
// eslint-disable-next-line max-lines-per-function -- The route registry is intentionally adjacent for direct-route review.
export function createAppRouter(
  authenticated: boolean,
  seams: RouterSeams = {}
) {
  const navEntries = resolveNavigation(seams)
  const modules = resolveRouteModules(seams)
  const SearchRoute = lazy(modules.search)
  const CollectionsRoute = lazy(modules.collections)
  const CaptureRoute = lazy(modules.capture)
  const OperationsRoute = lazy(modules.operations)
  const ReaderRoute = lazy(modules.reader)
  const TagsRoute = lazy(modules.tags)
  const DigestsRoute = lazy(modules.digests)
  const FeedsRoute = lazy(modules.feeds)
  const QuestionsRoute = lazy(modules.questions)
  const GithubRoute = lazy(modules.github)
  const VaultRoute = lazy(modules.vault)
  const NotesRoute = lazy(modules.notes)
  const SitesRoute = lazy(modules.sites)
  const SessionsRoute = lazy(modules.sessions)
  const DevicesRoute = lazy(modules.devices)
  const PasskeysRoute = lazy(modules.passkeys)
  const socialViews = {
    x: lazy(modules.x),
    instagram: lazy(modules.instagram),
    threads: lazy(modules.threads),
  }
  const ChatGptRoute = lazy(modules.chatgpt)
  const ClaudeRoute = lazy(modules.claude)
  const ConnectionsRoute = lazy(modules.connections)
  const OperationsAdminRoute = lazy(modules.operationsAdmin)
  const OperationAdminDetailRoute = lazy(modules.operationAdminDetail)
  const SchedulesAdminRoute = lazy(modules.schedulesAdmin)
  const AuditAdminRoute = lazy(modules.auditAdmin)
  const ModelUsageAdminRoute = lazy(modules.modelUsageAdmin)

  return createBrowserRouter([
    { path: "/login", element: <LoginPage /> },
    {
      path: "*",
      element: authenticated ? (
        <Shell entries={navEntries} />
      ) : (
        <RedirectToLogin />
      ),
      children: [
        {
          path: "capture",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "capture")}
              view={CaptureRoute}
            />
          ),
        },
        {
          path: "operations/:operationId",
          element: <FeatureRoute view={OperationsRoute} />,
        },
        {
          index: true,
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "search")}
              view={SearchRoute}
            />
          ),
        },
        {
          path: "collections",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "collections")}
              view={CollectionsRoute}
            />
          ),
        },
        {
          path: "collections/:collectionId",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "collections")}
              view={CollectionsRoute}
            />
          ),
        },
        {
          path: "tags",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "tags")}
              view={TagsRoute}
            />
          ),
        },
        {
          path: "digests/:resultId?",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "digests")}
              view={DigestsRoute}
            />
          ),
        },
        {
          // No gate: the questions of the user stay when no new one is taken.
          path: "ask/:questionId?",
          element: <FeatureRoute view={QuestionsRoute} />,
        },
        {
          path: "feeds/:feedId?",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "feeds")}
              view={FeedsRoute}
            />
          ),
        },
        {
          path: "github",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "github")}
              view={GithubRoute}
            />
          ),
        },
        {
          path: "github/:repositoryId",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "github")}
              view={GithubRoute}
            />
          ),
        },
        {
          path: "vault",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "vault")}
              view={VaultRoute}
            />
          ),
        },
        {
          path: "vault/:mirrorId",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "vault")}
              view={VaultRoute}
            />
          ),
        },
        ...["notes", "notes/:connectionId", "notes/conflicts/:conflictId"].map(
          (path) => ({
            path,
            element: (
              <FeatureRoute
                entry={navEntries.find((entry) => entry.id === "notes")}
                view={NotesRoute}
              />
            ),
          })
        ),
        ...["sites", "sites/:siteId", "sites/:siteId/sign-in"].map((path) => ({
          path,
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "sites")}
              view={SitesRoute}
            />
          ),
        })),
        ...socialRoutes(navEntries, socialViews),
        {
          path: "archives/chatgpt/:view?/:itemId?",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "chatgpt-archive")}
              view={ChatGptRoute}
            />
          ),
        },
        {
          path: "archives/claude/:view?/:itemId?",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "claude-archive")}
              view={ClaudeRoute}
            />
          ),
        },
        {
          path: "connections",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "connections")}
              view={ConnectionsRoute}
            />
          ),
        },
        {
          path: "ops",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "ops")}
              view={OperationsAdminRoute}
            />
          ),
        },
        {
          path: "ops/operations/:operationId",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "ops")}
              view={OperationAdminDetailRoute}
            />
          ),
        },
        {
          path: "ops/schedules",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "ops-schedules")}
              view={SchedulesAdminRoute}
            />
          ),
        },
        {
          path: "ops/audit",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "ops-audit")}
              view={AuditAdminRoute}
            />
          ),
        },
        {
          path: "ops/model-usage",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "ops-model-usage")}
              view={ModelUsageAdminRoute}
            />
          ),
        },
        {
          path: "sessions",
          element: <FeatureRoute view={SessionsRoute} />,
        },
        {
          path: "devices",
          element: <FeatureRoute view={DevicesRoute} />,
        },
        {
          path: "passkeys",
          element: <FeatureRoute entry={PASSKEYS_ENTRY} view={PasskeysRoute} />,
        },
        {
          path: "documents/:documentId",
          element: (
            <FeatureRoute
              entry={navEntries.find((entry) => entry.id === "search")}
              view={ReaderRoute}
            />
          ),
        },
        { path: "*", element: <RouteNotFound /> },
      ],
    },
  ])
}

function socialRoutes(
  navEntries: readonly NavEntry[],
  views: Readonly<Record<string, ComponentType>>
) {
  return Object.entries(views).map(([provider, view]) => ({
    path: `social/${provider}/:postId?`,
    element: (
      <FeatureRoute
        entry={navEntries.find((entry) => entry.id === provider)}
        view={view}
      />
    ),
  }))
}

function resolveNavigation(seams: RouterSeams): readonly NavEntry[] {
  return seams.navEntries ?? NAV_ENTRIES
}
