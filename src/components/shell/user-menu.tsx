import { useState } from "react"
import { useNavigate } from "react-router"
import { PASSKEYS_ENTRY } from "@/app/navigation"
import { useCapabilities } from "@/capabilities/capabilities-context"
import { evaluateGate } from "@/capabilities/gating"
import { SignOutDialog } from "@/components/shell/sign-out-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/** The account menu. Its one destructive action always asks first. */
export function UserMenu() {
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)
  const passkeys = evaluateGate(PASSKEYS_ENTRY, useCapabilities())

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          data-slot="account-menu-trigger"
          className="rounded-lg px-2 py-1 text-body font-medium text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Account
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setConfirming(true)}>
            Sign out…
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => void navigate("/sessions")}>
            Sessions
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => void navigate("/devices")}>
            Devices
          </DropdownMenuItem>
          {passkeys.state === "available" ? (
            <DropdownMenuItem
              onClick={() => void navigate(PASSKEYS_ENTRY.path)}
            >
              {PASSKEYS_ENTRY.label}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <SignOutDialog open={confirming} onOpenChange={setConfirming} />
    </>
  )
}
