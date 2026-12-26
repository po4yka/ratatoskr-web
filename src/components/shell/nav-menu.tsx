import { Menu } from "@base-ui/react/menu"
import { ChevronDownIcon } from "lucide-react"
import { Link } from "react-router"
import type { NavEntry } from "@/app/navigation"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export function NavLink({ entry }: { readonly entry: NavEntry }) {
  return (
    <Link
      className="inline-flex min-h-7 min-w-7 items-center text-body text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      to={entry.path}
    >
      {entry.label}
    </Link>
  )
}

/**
 * A group of the navigation as a menu of real links. A menu for one entry only
 * costs a step, so that entry is a link of its own.
 */
export function NavMenu({
  label,
  entries,
}: {
  readonly label: string
  readonly entries: readonly NavEntry[]
}) {
  if (entries.length === 0) return null
  if (entries.length === 1) return <NavLink entry={entries[0]} />
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex min-h-7 items-center gap-1 rounded-lg text-body text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:text-foreground">
        {label}
        <ChevronDownIcon aria-hidden="true" className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-auto min-w-48">
        {entries.map((entry) => (
          <Menu.LinkItem
            className="flex min-h-9 items-center rounded-lg px-3 text-body outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
            closeOnClick
            key={entry.id}
            render={<Link to={entry.path} />}
          >
            {entry.label}
          </Menu.LinkItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
