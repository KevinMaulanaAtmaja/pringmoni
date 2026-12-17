import { auth } from "@/lib/auth"
import { ClockDisplay } from "./ClockDisplay"
import { StaleNotificationBell } from "./StaleNotificationBell"
import { LogoutButton } from "./LogoutButton"

export async function Header() {
  const session = await auth()
 
  return (
    <header className="mb-3 flex w-full items-center justify-between border-b border-border pb-2">
      <div className="flex items-center gap-2">
        <div className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
          {session?.user?.name?.charAt(0).toUpperCase() || "U"}
        </div>
        <div>
          <p className="text-xs font-semibold text-foreground">{session?.user?.name || "User"}</p>
          <p className="text-xs capitalize text-muted-foreground">{session?.user?.role || "User"}</p>
        </div>
      </div>
      <div className="flex-1 flex justify-center">
        <ClockDisplay />
      </div>
      <div className="flex justify-end shrink-0 items-center gap-4">
        <StaleNotificationBell />
        <LogoutButton />
      </div>
    </header>
  )
}
