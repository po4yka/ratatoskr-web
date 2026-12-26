import { Menu } from "@base-ui/react/menu"
import { ChevronDownIcon } from "lucide-react"
import { Link } from "react-router"
import type { NavEntry } from "@/app/navigation"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/** A group of the navigation as a menu of real links. */
export function NavMenu({
  label,
  entries,
}: {
  readonly label: string
  readonly entries: readonly NavEntry[]
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex min-h-7 items-center gap-1 rounded-lg text-body text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:text-foreground">
        {label}
        <ChevronDownIcon aria-hidden="true" className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-auto min-w-48">
        {entries.map((entry) => (
          <Menu.LinkItem
            className="flex min-h-9 items-center rounded-lg px-3 text-body outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-highlighted:bg-accent data-highlighted:text-accent-foreground"
            closeOnClick
            key={entry.id}
            render={<Link to={entry.path}>{entry.label}</Link>}
          />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
