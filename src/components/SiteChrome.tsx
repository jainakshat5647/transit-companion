import { Link, useNavigate } from "@tanstack/react-router";
import { BusFront, LogOut, Moon, Sun } from "lucide-react";
import { toast } from "sonner";

import { SchemaModal } from "@/components/SchemaModal";
import { useTransit } from "@/components/TransitProvider";
import { ROLE_LABELS } from "@/services/authService";

const navLink =
  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground data-[status=active]:bg-primary data-[status=active]:text-primary-foreground";

export function Navbar() {
  const { savedRoutes, session, theme, toggleTheme, signOut } = useTransit();
  const navigate = useNavigate();
  return (
    <header className="glass-nav sticky top-0 z-40 border-b border-border">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl hero-gradient text-hero-foreground shadow-soft">
              <BusFront className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-extrabold leading-tight text-foreground sm:text-base">
                Public Transport Helper
              </span>
              <span className="block truncate text-[11px] font-medium leading-tight text-muted-foreground">
                GLA University &amp; Mathura Smart Transit Guide
              </span>
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            <span
              data-testid="role-badge"
              className="hidden rounded-full bg-success-soft px-2.5 py-1 text-xs font-bold text-success-strong sm:inline-flex"
            >
              {ROLE_LABELS[session.role]}
            </span>
            <button
              type="button"
              onClick={() => {
                signOut();
                toast.success("Signed out — choose a role to continue");
                void navigate({ to: "/auth" });
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground transition-colors hover:border-primary hover:bg-accent sm:text-sm"
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Logout / Switch Role</span>
              <span className="sm:hidden">Logout</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="grid size-9 place-items-center rounded-full border border-border bg-card text-foreground hover:bg-accent"
            >
              {theme === "dark" ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
        <nav aria-label="Main" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-2.5">
          <Link to="/" activeOptions={{ exact: true, includeSearch: false }} className={navLink}>
            Plan Journey
          </Link>
          <Link to="/directory" activeOptions={{ includeSearch: false }} className={navLink}>
            Route Directory
          </Link>
          <Link to="/details" activeOptions={{ includeSearch: false }} className={navLink}>
            Route Details
          </Link>
          <Link to="/saved" className={navLink}>
            Saved Routes
            <span
              data-testid="saved-count"
              aria-label={`${savedRoutes.length} saved`}
              className="grid min-w-5 place-items-center rounded-full bg-success px-1.5 text-[11px] font-bold leading-5 text-success-foreground"
            >
              {savedRoutes.length}
            </span>
          </Link>
          {session.role === "builder" && (
            <Link to="/admin" className={navLink}>
              Admin Portal
            </Link>
          )}
          <span className="ml-auto inline-flex shrink-0 items-center rounded-full bg-success-soft px-2.5 py-1 text-xs font-bold text-success-strong sm:hidden">
            {ROLE_LABELS[session.role]}
          </span>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-12 border-t border-border bg-card">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-6 sm:flex-row sm:items-center sm:px-6">
        <div className="text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">Public Transport Helper — GLA University &amp; Mathura</p>
          <p className="mt-0.5">
            Static Schedule — curated reference timings. No live GPS tracking. Confirm fares with the driver before
            boarding.
          </p>
        </div>
        <SchemaModal />
      </div>
    </footer>
  );
}
