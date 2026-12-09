import { createFileRoute } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowLeftRight,
  ChevronDown,
  Globe2,
  Loader2,
  MapPin,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AssistantPanel } from "@/components/AssistantPanel";
import { StaticScheduleBadge } from "@/components/Badges";
import { NetworkMap } from "@/components/NetworkMap";
import { SelectedRouteDetailsPanel, UnifiedRouteCard } from "@/components/ResultCards";
import { primaryButton } from "@/components/RouteActions";
import { StopSelect } from "@/components/StopSelect";
import { useTransit } from "@/components/TransitProvider";
import { CITIES, type CityId } from "@/data/cities";
import { cn } from "@/lib/utils";
import { ERR_EMPTY, ERR_SAME } from "@/utils/routing";
import { pageMeta } from "@/utils/seo";
import {
  applyRouteFiltersAndSort,
  buildCuratedRouteOptions,
  fetchWorldwideOsrmRoutes,
  getShortestAndCheapestIds,
  locationsEqual,
  stopToLocation,
  type ModeFilter,
  type RouteSortOption,
  type SelectedLocation,
  type UnifiedRouteOption,
} from "@/utils/worldTransit";

interface PlanSearch {
  from?: string;
  to?: string;
}

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): PlanSearch => {
    const from = search["from"];
    const to = search["to"];
    return {
      ...(typeof from === "string" && from ? { from } : {}),
      ...(typeof to === "string" && to ? { to } : {}),
    };
  },
  head: () =>
    pageMeta(
      "Plan Journey — Public Transport Helper",
      "Smart Multi-City & Worldwide Transit Guide. Find direct, 1-transfer, and OpenStreetMap routes with fares, distances, and static timings.",
    ),
  component: PlanJourneyPage,
});

const SORT_OPTIONS: { id: RouteSortOption; label: string }[] = [
  { id: "shortest", label: "Shortest Path (Distance: Low to High)" },
  { id: "longest", label: "Longest Path (Distance: High to Low)" },
  { id: "fare-asc", label: "Fare: Low to High" },
  { id: "fare-desc", label: "Fare: High to Low" },
  { id: "fastest", label: "Fastest Route (Time: Low to High)" },
];

const MODE_FILTERS: ModeFilter[] = ["All", "Bus", "Auto", "E-Rickshaw", "Metro"];

function PlanJourneyPage() {
  const { db, cityId, setCityId, activeCity } = useTransit();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const [fromLoc, setFromLoc] = useState<SelectedLocation | null>(null);
  const [toLoc, setToLoc] = useState<SelectedLocation | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [rawRoutes, setRawRoutes] = useState<UnifiedRouteOption[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [loadingRoutes, setLoadingRoutes] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState(false);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortBy, setSortBy] = useState<RouteSortOption>("shortest");
  const [modeFilter, setModeFilter] = useState<ModeFilter>("All");
  const [selectedRouteId, setSelectedRouteId] = useState<string>("");

  const searchAbortRef = useRef<AbortController | null>(null);

  // Hydrate curated URL search params if present
  useEffect(() => {
    if (!search.from || !search.to) return;
    const fStop = db.stops.find((s) => s.id === search.from);
    const tStop = db.stops.find((s) => s.id === search.to);
    if (fStop && tStop) {
      const f = stopToLocation(fStop, activeCity);
      const t = stopToLocation(tStop, activeCity);
      setFromLoc(f);
      setToLoc(t);
      if (f.id === t.id) {
        setError(ERR_SAME);
        setRawRoutes([]);
      } else {
        setError(null);
        const curated = buildCuratedRouteOptions(db, activeCity, f.id, t.id);
        setRawRoutes(curated);
        setHasSearched(true);
      }
    }
  }, [search.from, search.to, db, activeCity]);

  const executeSearch = useCallback(
    async (from: SelectedLocation | null, to: SelectedLocation | null) => {
      if (!from || !to) {
        setError(ERR_EMPTY);
        return;
      }
      if (locationsEqual(from, to)) {
        setError(ERR_SAME);
        setRawRoutes([]);
        setHasSearched(false);
        return;
      }

      setError(null);
      setHasSearched(true);
      setFallbackNotice(false);
      searchAbortRef.current?.abort();

      if (from.source === "curated" && to.source === "curated") {
        void navigate({ to: ".", search: { from: from.id, to: to.id }, replace: true });
        const curated = buildCuratedRouteOptions(db, activeCity, from.id, to.id);
        if (curated.length > 0) {
          setRawRoutes(curated);
          setLoadingRoutes(false);
          return;
        }
      } else {
        void navigate({ to: ".", search: {}, replace: true });
      }

      // Worldwide or non-curated pair -> OSRM alternative road/transit routing
      const controller = new AbortController();
      searchAbortRef.current = controller;
      setLoadingRoutes(true);
      try {
        const res = await fetchWorldwideOsrmRoutes(from, to, controller.signal);
        setRawRoutes(res.routes);
        setFallbackNotice(res.fallbackUsed);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        toast.error("Could not fetch routes right now — please try again.");
      } finally {
        setLoadingRoutes(false);
      }
    },
    [db, activeCity, navigate],
  );

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void executeSearch(fromLoc, toLoc);
  };

  const handleCityChange = (nextCityId: CityId) => {
    searchAbortRef.current?.abort();
    setCityId(nextCityId);
    setFromLoc(null);
    setToLoc(null);
    setRawRoutes([]);
    setSelectedRouteId("");
    setHasSearched(false);
    setError(null);
    setFallbackNotice(false);
    setModeFilter("All");
    void navigate({ to: ".", search: {}, replace: true });
  };

  const handleSetFrom = useCallback(
    (loc: SelectedLocation) => {
      setFromLoc(loc);
      toast.success(`From set to ${loc.name}`);
      if (toLoc) {
        void executeSearch(loc, toLoc);
      } else {
        setError(null);
      }
    },
    [toLoc, executeSearch],
  );

  const handleSetTo = useCallback(
    (loc: SelectedLocation) => {
      setToLoc(loc);
      toast.success(`To set to ${loc.name}`);
      if (fromLoc) {
        void executeSearch(fromLoc, loc);
      } else {
        setError(null);
      }
    },
    [fromLoc, executeSearch],
  );

  const swap = () => {
    const nextFrom = toLoc;
    const nextTo = fromLoc;
    setFromLoc(nextFrom);
    setToLoc(nextTo);
    if (nextFrom && nextTo) {
      void executeSearch(nextFrom, nextTo);
    } else {
      setError(null);
    }
  };

  const filteredRoutes = useMemo(
    () => applyRouteFiltersAndSort(rawRoutes, sortBy, modeFilter),
    [rawRoutes, sortBy, modeFilter],
  );

  const { shortestId, cheapestId } = useMemo(
    () => getShortestAndCheapestIds(filteredRoutes),
    [filteredRoutes],
  );

  // Ensure selectedRoute stays synced to the visible sorted list
  useEffect(() => {
    if (filteredRoutes.length === 0) {
      setSelectedRouteId("");
      return;
    }
    if (!filteredRoutes.some((r) => r.id === selectedRouteId)) {
      setSelectedRouteId(filteredRoutes[0]!.id);
    }
  }, [filteredRoutes, selectedRouteId]);

  const selectedRoute = useMemo(
    () => filteredRoutes.find((r) => r.id === selectedRouteId) ?? null,
    [filteredRoutes, selectedRouteId],
  );

  const activeFilterCount = (modeFilter !== "All" ? 1 : 0) + (sortBy !== "shortest" ? 1 : 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="hero-gradient relative overflow-hidden rounded-3xl px-5 py-6 text-hero-foreground shadow-soft sm:px-8 sm:py-8">
        <svg viewBox="0 0 400 120" className="pointer-events-none absolute inset-y-0 right-0 hidden h-full opacity-70 md:block" aria-hidden="true">
          <path d="M20 100 C 110 40, 170 110, 250 60 S 350 20, 400 44" fill="none" strokeWidth="3" strokeLinecap="round" className="route-glow text-success" style={{ stroke: "currentColor" }} />
          <path d="M40 30 C 130 70, 200 10, 290 46 S 370 96, 400 84" fill="none" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 9" className="text-accent-blue" style={{ stroke: "currentColor" }} />
          {[
            [112, 62],
            [250, 60],
            [344, 30],
          ].map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="6" strokeWidth="3" style={{ fill: "var(--hero-to)", stroke: "var(--hero-foreground)" }} />
          ))}
        </svg>
        <div className="relative max-w-2xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-hero-foreground/20 bg-hero-foreground/10 px-3 py-1 text-xs font-bold uppercase tracking-wide">
            <span className="size-2 rounded-full bg-success" />
            Smart Multi-City &amp; Worldwide Transit Guide
          </p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Plan Journey</h1>
          <p className="mt-2 text-sm text-hero-muted sm:text-base">
            Pick a curated city or search any location worldwide via OpenStreetMap. Compare Bus, Metro, Shared Auto &amp;
            E-Rickshaw routes by shortest path, fare, and travel time.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <StaticScheduleBadge />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success px-3 py-1 text-xs font-bold text-success-foreground">
              {activeCity.id === "worldwide" ? "Global OSM Search" : `${db.stops.length} curated stops`}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-blue px-3 py-1 text-xs font-bold text-hero-foreground">
              {activeCity.id === "worldwide" ? "OSRM Multi-Route" : `${db.routes.length} routes`}
            </span>
          </div>
        </div>
      </header>

      {/* City / Area Selector Bar */}
      <section className="surface mt-6 p-4 sm:p-5" aria-label="Select City or Area">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <label htmlFor="city-area-select" className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              <MapPin className="size-3.5 text-primary" aria-hidden="true" />
              Select City / Area
            </label>
            <p className="mt-0.5 text-xs text-muted-foreground">{activeCity.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              id="city-area-select"
              data-testid="city-selector"
              value={cityId}
              onChange={(e) => handleCityChange(e.target.value as CityId)}
              className="rounded-xl border border-input bg-card px-3.5 py-2 text-sm font-bold text-foreground shadow-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {CITIES.map((city) => (
                <option key={city.id} value={city.id}>
                  {city.name}
                </option>
              ))}
            </select>
            <div className="hidden flex-wrap gap-1.5 xl:flex">
              {CITIES.map((city) => (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => handleCityChange(city.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors",
                    cityId === city.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground hover:border-primary hover:bg-primary-soft",
                  )}
                >
                  {city.id === "worldwide" && <Globe2 className="size-3.5" aria-hidden="true" />}
                  {city.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left Column: Planner Form + Multiple Routes List + Filters */}
        <div className="min-w-0 space-y-6 lg:col-span-5">
          <form onSubmit={onSubmit} noValidate className="surface p-4 sm:p-5" aria-label="Journey planner">
            <div className="relative space-y-3">
              <StopSelect
                label="From"
                placeholder={
                  cityId === "worldwide" ? "Search any origin worldwide" : `Choose ${activeCity.name} stop or search worldwide`
                }
                city={activeCity}
                stops={db.stops}
                value={fromLoc}
                onChange={(loc) => {
                  setFromLoc(loc);
                  setError(null);
                }}
                invalid={error !== null}
              />
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={swap}
                  aria-label="Swap origin and destination"
                  className="grid size-10 place-items-center rounded-full border border-border bg-card text-primary shadow-soft transition-transform hover:rotate-180 hover:bg-primary-soft"
                >
                  <ArrowLeftRight className="size-4 rotate-90" aria-hidden="true" />
                </button>
              </div>
              <StopSelect
                label="To"
                placeholder={
                  cityId === "worldwide" ? "Search any destination worldwide" : `Choose ${activeCity.name} stop or search worldwide`
                }
                city={activeCity}
                stops={db.stops}
                value={toLoc}
                onChange={(loc) => {
                  setToLoc(loc);
                  setError(null);
                }}
                invalid={error !== null}
              />
            </div>

            {error && (
              <p role="alert" className="mt-3 flex items-start gap-1.5 text-sm font-semibold text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            )}

            <button type="submit" disabled={loadingRoutes} className={`${primaryButton} mt-4 w-full`}>
              {loadingRoutes ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Search className="size-4" aria-hidden="true" />
              )}
              {loadingRoutes ? "Finding Routes…" : "Find Routes"}
            </button>

            <div className="mt-4 border-t border-border pt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Quick presets</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {activeCity.presets.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      const fStop = db.stops.find((s) => s.id === preset.fromId);
                      const tStop = db.stops.find((s) => s.id === preset.toId);
                      if (!fStop || !tStop) return;
                      const f = stopToLocation(fStop, activeCity);
                      const t = stopToLocation(tStop, activeCity);
                      setFromLoc(f);
                      setToLoc(t);
                      void executeSearch(f, t);
                    }}
                    className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft"
                  >
                    {preset.label}
                  </button>
                ))}
                {activeCity.worldExamples?.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => {
                      const f: SelectedLocation = {
                        id: `ex_from_${ex.from.lat}`,
                        name: ex.from.name,
                        landmark: ex.from.landmark,
                        lat: ex.from.lat,
                        lng: ex.from.lng,
                        source: "nominatim",
                      };
                      const t: SelectedLocation = {
                        id: `ex_to_${ex.to.lat}`,
                        name: ex.to.name,
                        landmark: ex.to.landmark,
                        lat: ex.to.lat,
                        lng: ex.to.lng,
                        source: "nominatim",
                      };
                      setFromLoc(f);
                      setToLoc(t);
                      void executeSearch(f, t);
                    }}
                    className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>
          </form>

          {/* Route Results + Count Header + Filters Menu */}
          <section aria-labelledby="results-title" aria-live="polite" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="results-title" className="text-lg font-extrabold text-foreground" data-testid="routes-count-header">
                  {loadingRoutes
                    ? "Searching routes…"
                    : hasSearched
                      ? `${filteredRoutes.length} Route${filteredRoutes.length === 1 ? "" : "s"} Available`
                      : "Available Routes"}
                </h2>
                {hasSearched && fromLoc && toLoc && (
                  <p className="text-xs text-muted-foreground">
                    {fromLoc.name} → {toLoc.name}
                  </p>
                )}
              </div>

              {rawRoutes.length > 0 && (
                <button
                  type="button"
                  data-testid="filters-toggle"
                  aria-expanded={filtersOpen}
                  onClick={() => setFiltersOpen((prev) => !prev)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors",
                    filtersOpen || activeFilterCount > 0
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary hover:bg-accent",
                  )}
                >
                  <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                  Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                  <ChevronDown
                    className={cn("size-3.5 transition-transform", filtersOpen && "rotate-180")}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>

            {/* Filters Dropdown / Panel */}
            {filtersOpen && rawRoutes.length > 0 && (
              <div className="surface space-y-3 p-3.5" data-testid="filters-menu">
                <div>
                  <label htmlFor="route-sort-select" className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    Sort routes by
                  </label>
                  <select
                    id="route-sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as RouteSortOption)}
                    className="mt-1 block w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-bold text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {SORT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    Transport mode
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="Filter by transport mode">
                    {MODE_FILTERS.map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={modeFilter === mode}
                        onClick={() => setModeFilter(mode)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-xs font-bold transition-colors",
                          modeFilter === mode
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-foreground hover:border-primary",
                        )}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {fallbackNotice && (
              <p className="rounded-xl border border-pill-foreground/25 bg-pill px-3 py-2 text-xs font-semibold text-pill-foreground">
                Showing estimated corridor options (live road routing unavailable for this pair).
              </p>
            )}

            {!hasSearched && !loadingRoutes && (
              <p className="surface p-5 text-sm text-muted-foreground">
                Choose a <strong className="text-foreground">From</strong> and <strong className="text-foreground">To</strong>{" "}
                location (or tap any stop on the map) and press <strong className="text-foreground">Find Routes</strong> to
                compare available options.
              </p>
            )}

            {hasSearched && !loadingRoutes && filteredRoutes.length === 0 && (
              <div className="surface p-5 text-center">
                <p className="text-sm font-bold text-foreground">No routes match the current mode filter</p>
                <button
                  type="button"
                  onClick={() => {
                    setModeFilter("All");
                    setSortBy("shortest");
                  }}
                  className="mt-2 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-bold text-foreground hover:bg-accent"
                >
                  Reset Filters
                </button>
              </div>
            )}

            {!loadingRoutes &&
              filteredRoutes.map((option) => (
                <UnifiedRouteCard
                  key={option.id}
                  option={option}
                  selected={option.id === selectedRouteId}
                  isShortest={option.id === shortestId}
                  isCheapest={option.id === cheapestId}
                  onSelect={() => setSelectedRouteId(option.id)}
                />
              ))}
          </section>
        </div>

        {/* Right Column: Interactive Leaflet Map + Selected Route Details Panel + Helper */}
        <div className="min-w-0 space-y-6 lg:col-span-7">
          <NetworkMap
            fromLocation={fromLoc}
            toLocation={toLoc}
            selectedRoute={selectedRoute}
            onSetFrom={handleSetFrom}
            onSetTo={handleSetTo}
          />

          {selectedRoute && <SelectedRouteDetailsPanel option={selectedRoute} />}

          <AssistantPanel fromId={fromLoc?.id ?? ""} toId={toLoc?.id ?? ""} />
        </div>
      </div>
    </div>
  );
}
