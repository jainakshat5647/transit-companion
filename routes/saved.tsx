import { createFileRoute, Link } from "@tanstack/react-router";
import { BookmarkX, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { actionButton, CopyWhatsAppButton, primaryButton } from "@/components/RouteActions";
import { RouteCard } from "@/components/RouteCard";
import { useTransit } from "@/components/TransitProvider";
import { pageMeta } from "@/utils/seo";

export const Route = createFileRoute("/saved")({
  head: () =>
    pageMeta(
      "Saved Routes — Public Transport Helper",
      "Your bookmarked public transport routes across cities, ready to open or share on WhatsApp.",
    ),
  component: SavedPage,
});

function SavedPage() {
  const { savedRoutes, session, toggleFavourite, ready } = useTransit();
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">Saved Routes</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Bookmarks for <strong className="text-foreground">{session.display_name}</strong>, stored in the online database for this browser.
      </p>

      {savedRoutes.length === 0 ? (
        <div className="surface mt-6 flex flex-col items-center p-10 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">
            <BookmarkX className="size-7" aria-hidden="true" />
          </span>
          <p className="mt-4 text-lg font-bold text-foreground">
            {ready ? "No saved routes yet" : "Loading your saved routes…"}
          </p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Tap Save on any route to keep it here for quick access before your trip.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link to="/directory" className={primaryButton}>
              Browse Route Directory
            </Link>
            <Link to="/" className={actionButton}>
              Plan a Journey
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {savedRoutes.map((route) => (
            <RouteCard
              key={route.id}
              route={route}
              actions={
                <>
                  <CopyWhatsAppButton route={route} />
                  <button
                    type="button"
                    onClick={() => {
                      toggleFavourite(route.id)
                        .then(() => toast.success("Removed from Saved Routes", { description: route.label }))
                        .catch((error: unknown) =>
                          toast.error(error instanceof Error ? error.message : "Couldn't remove it — please try again"),
                        );
                    }}
                    className={`${actionButton} text-destructive hover:bg-destructive/10`}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Remove
                  </button>
                </>
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
