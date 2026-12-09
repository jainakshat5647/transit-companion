import { Bookmark, BookmarkCheck, Share2 } from "lucide-react";
import { toast } from "sonner";

import { useTransit } from "@/components/TransitProvider";
import { cn } from "@/lib/utils";
import type { Route, Stop } from "@/types";
import { buildWhatsAppText, copyText } from "@/utils/share";

export const actionButton =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-soft transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60";

export function SaveButton({ route, className }: { route: Route; className?: string }) {
  const { isSaved, toggleFavourite } = useTransit();
  const saved = isSaved(route.id);
  return (
    <button
      type="button"
      aria-pressed={saved}
      onClick={() => {
        toggleFavourite(route.id)
          .then((nowSaved) =>
            toast.success(nowSaved ? "Route saved" : "Removed from Saved Routes", { description: route.label }),
          )
          .catch((error: unknown) =>
            toast.error(error instanceof Error ? error.message : "Couldn't update Saved Routes — please try again"),
          );
      }}
      className={cn(
        actionButton,
        saved && "border-success bg-success-soft text-success-strong hover:bg-success-soft",
        className,
      )}
    >
      {saved ? (
        <BookmarkCheck className="size-4" aria-hidden="true" />
      ) : (
        <Bookmark className="size-4" aria-hidden="true" />
      )}
      {saved ? "Saved" : "Save"}
    </button>
  );
}

export function CopyWhatsAppButton({
  route,
  segment,
  className,
}: {
  route: Route;
  segment?: Stop[];
  className?: string;
}) {
  const { db } = useTransit();
  return (
    <button
      type="button"
      onClick={async () => {
        const ok = await copyText(buildWhatsAppText(db, route, new Date(), segment));
        if (ok) toast.success("Copied for WhatsApp", { description: "Paste it into any chat." });
        else toast.error("Couldn't copy — please try again");
      }}
      className={cn(actionButton, className)}
    >
      <Share2 className="size-4" aria-hidden="true" />
      Copy for WhatsApp
    </button>
  );
}
