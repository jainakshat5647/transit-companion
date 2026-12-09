import { Link } from "@tanstack/react-router";
import { ArrowRight, Route as RouteIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Countdown, FarePill } from "@/components/Badges";
import { actionButton } from "@/components/RouteActions";
import { useTransit } from "@/components/TransitProvider";
import type { Route } from "@/types";
import { routeColor } from "@/utils/mapLayout";
import { getRouteStops } from "@/utils/routing";

/** Shared route summary card for the directory and saved-routes grids. */
export function RouteCard({ route, actions }: { route: Route; actions: ReactNode }) {
  const { db } = useTransit();
  const stops = getRouteStops(db, route.id);
  const first = stops[0];
  const last = stops.at(-1);
  const index = db.routes.findIndex((r) => r.id === route.id);
  return (
    <article className="surface card-lift flex flex-col p-4 sm:p-5" data-testid="route-card">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
        <span
          className="mt-1 h-10 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: routeColor(index) }}
          aria-hidden="true"
        />
        <div className="min-w-0">
          <h3 className="text-base font-bold text-foreground">{route.label}</h3>
          {first && last && (
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              <span>{first.name}</span>
              <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{last.name}</span>
              <span>• {stops.length} stops</span>
            </p>
          )}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">Via: </span>
        {stops.length > 2
          ? stops
              .slice(1, -1)
              .map((s) => s.name)
              .join(", ")
          : "no intermediate stops"}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <FarePill note={route.fare_note} />
        <Countdown routeId={route.id} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
        <Link to="/details" search={{ route: route.id }} className={actionButton}>
          <RouteIcon className="size-4" aria-hidden="true" />
          View Details
        </Link>
        {actions}
      </div>
    </article>
  );
}
