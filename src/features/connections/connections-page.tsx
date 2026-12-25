import { Link } from "react-router"
import { AccountSection } from "@/features/github/account-section"

/** `/connections`: the accounts at the providers, as far as a route tells. */
export default function ConnectionsPage() {
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-heading-sm font-semibold">Connections</h1>
      <p className="text-body">
        The operator of your server connects the accounts. This page shows them
        and cannot change them.
      </p>
      <AccountSection title="GitHub" />
      <Link
        className="inline-flex min-h-7 items-center self-start text-body underline underline-offset-4"
        to="/github"
      >
        Open the repositories
      </Link>
      <p className="text-body text-muted-foreground">
        No route tells the state of X, Instagram and Threads yet.
      </p>
    </section>
  )
}
