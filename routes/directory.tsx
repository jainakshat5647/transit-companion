import { createFileRoute } from "@tanstack/react-router";
import { MapPin, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { StaticScheduleBadge } from "@/components/Badges";
import { CopyWhatsAppButton, SaveButton } from "@/components/RouteActions";
import { RouteCard } from "@/components/RouteCard";
import { useTransit } from "@/components/TransitProvider";
import { CITIES, inferRouteMode, type CityId } from "@/data/cities";
import { cn } from "@/lib/utils";
import { isBudgetRoute } from "@/utils/fares";
import { getRouteStops } from "@/utils/routing";
import { pageMeta } from "@/utils/seo";

interface DirectorySearch {
  q?: string;
  filter?: string;
}

const FILTERS = [
  { id: "all", label: "All" },
  { id: "Bus", label: "Bus" },
  { id: "Metro", label: "Metro" },
  { id: "Auto", label: "Auto" },
  { id: "E-Rickshaw", label: "E-Rickshaw" },
  { id: "budget", label: "Budget ≤ ₹30" },
] as const;
type FilterId = (typeof FILTERS)[number]["id"];

export const Route = createFileRoute("/directory")({
  validateSearch: (search: Record<string, unknown>): DirectorySearch => {
    const q = search["q"];
    const filter = search["filter"];
    return {
      ...(typeof q === "string" && q ? { q } : {}),
      ...(typeof filter === "string" && filter ? { filter } : {}),
    };
  },
  head: () =>
    pageMeta(
      "Route Directory — Public Transport Helper",
      "Browse curated public transport routes across supported cities. Search by route, stop or landmark and filter by mode or budget.",
    ),
  component: DirectoryPage,
});

function DirectoryPage() {
  const { db, allCitiesDb, cityId, setCityId, activeCity } = useTransit();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [query, setQuery] = useState(search.q ?? "");
  const filter: FilterId = FILTERS.find((f) => f.id === search.filter)?.id ?? "all";

  const sourceDb = cityId === "worldwide" ? allCitiesDb : db;
  const routeModes = useMemo(
    () =>
      CITIES.reduce<Record<string, ReturnType<typeof inferRouteMode>>>((acc, c) => {
        for (const [id, mode] of Object.entries(c.routeModes)) acc[id] = mode;
        return acc;
      }, {}),
    [],
  );

  const update = (nextQuery: string, nextFilter: FilterId) => {
    void navigate({
      to: ".",
      replace: true,
      search: {
        ...(nextQuery.trim() ? { q: nextQuery.trim() } : {}),
        ...(nextFilter !== "all" ? { filter: nextFilter } : {}),
      },
    });
  };

  const routes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sourceDb.routes.filter((route) => {
      if (filter === "budget" && !isBudgetRoute(route.fare_note)) return false;
      if (filter !== "all" && filter !== "budget") {
        const mode = inferRouteMode(route, routeModes);
        if (mode !== filter) return false;
      }
      if (!q) return true;
      const haystack = [
        route.label,
        route.fare_note,
        ...getRouteStops(sourceDb, route.id).flatMap((s) => [s.name, s.landmark]),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [sourceDb, query, filter, routeModes]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">Route Directory</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {cityId === "worldwide"
              ? "Showing curated routes across all supported cities. Search by route name, stop or landmark."
              : `Curated routes in ${activeCity.name}. Search by route name, stop or landmark.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground">
            <MapPin className="size-3.5 text-primary" aria-hidden="true" />
            <span className="sr-only">Select City / Area</span>
            <select
              aria-label="Select City / Area"
              value={cityId}
              onChange={(e) => setCityId(e.target.value as CityId)}
              className="bg-transparent text-xs font-bold text-foreground outline-hidden"
            >
              {CITIES.map((city) => (
                <option key={city.id} value={city.id}>
                  {city.id === "worldwide" ? "All Curated Cities" : city.name}
                </option>
              ))}
            </select>
          </label>
          <StaticScheduleBadge />
        </div>
      </div>

      <div className="surface mt-6 p-4">
        <label className="flex items-center gap-2 rounded-xl border border-input bg-background px-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="sr-only">Search routes, stops or landmarks</span>
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              update(event.target.value, filter);
            }}
            placeholder="Search routes, stops or landmarks…"
            className="w-full min-w-0 bg-transparent py-2.5 text-sm text-foreground outline-hidden placeholder:text-muted-foreground"
          />
        </label>
        <div role="group" aria-label="Filter routes" className="mt-3 flex flex-wrap gap-2">
          {FILTERS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={filter === option.id}
              onClick={() => update(query, option.id)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors",
                filter === option.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary hover:bg-primary-soft",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-4 text-sm font-medium text-muted-foreground" aria-live="polite">
        Showing {routes.length} of {sourceDb.routes.length} routes
      </p>

      {routes.length === 0 ? (
        <div className="surface mt-3 p-8 text-center">
          <p className="text-base font-bold text-foreground">No routes match your search</p>
          <p className="mt-1 text-sm text-muted-foreground">Try a different stop name or clear the filters.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              update("", "all");
            }}
            className="mt-4 rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-accent"
          >
            Clear search and filters
          </button>
        </div>
      ) : (
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          {routes.map((route) => (
            <RouteCard
              key={route.id}
              route={route}
              actions={
                <>
                  <SaveButton route={route} />
                  <CopyWhatsAppButton route={route} />
                </>
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
