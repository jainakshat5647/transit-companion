import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, ArrowLeftRight, Info, Search } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { AssistantPanel } from "@/components/AssistantPanel";
import { StaticScheduleBadge } from "@/components/Badges";
import { NetworkMap, type ActiveLeg } from "@/components/NetworkMap";
import { DirectResultCard, TransferResultCard } from "@/components/ResultCards";
import { primaryButton } from "@/components/RouteActions";
import { StopSelect } from "@/components/StopSelect";
import { useTransit } from "@/components/TransitProvider";
import { STOP_IDS } from "@/data/seed";
import { NO_DIRECT_MESSAGE, planJourney, validateJourney } from "@/utils/routing";
import { pageMeta } from "@/utils/seo";

interface PlanSearch {
  from?: string;
  to?: string;
}

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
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
      "Plan Journey — Public Transport Helper (GLA University & Mathura)",
      "Find direct and 1-transfer shared-auto and bus routes between GLA University, Vrindavan temples and Mathura Junction, with static timings and fares.",
    ),
  component: PlanJourneyPage,
});

const PRESETS = [
  { label: "GLA → Mathura Jn", from: STOP_IDS.gla, to: STOP_IDS.mathuraJunction },
  { label: "GLA → Prem Mandir", from: STOP_IDS.gla, to: STOP_IDS.premMandir },
  { label: "GLA → Goverdhan Chauraha", from: STOP_IDS.gla, to: STOP_IDS.goverdhanChauraha },
];

function PlanJourneyPage() {
  const { db } = useTransit();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [fromId, setFromId] = useState(search.from ?? "");
  const [toId, setToId] = useState(search.to ?? "");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setFromId(search.from ?? "");
    setToId(search.to ?? "");
  }, [search.from, search.to]);

  const runSearch = (from: string, to: string) => {
    const problem = validateJourney(from, to);
    setError(problem);
    if (!problem) void navigate({ to: ".", search: { from, to } });
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    runSearch(fromId, toId);
  };

  const swap = () => {
    setFromId(toId);
    setToId(fromId);
    if (fromId && toId && fromId !== toId) runSearch(toId, fromId);
    else setError(null);
  };

  const fromStop = db.stops.find((s) => s.id === search.from);
  const toStop = db.stops.find((s) => s.id === search.to);
  const plan = useMemo(
    () => (fromStop && toStop && fromStop.id !== toStop.id ? planJourney(db, fromStop.id, toStop.id) : null),
    [db, fromStop, toStop],
  );

  const activeLegs = useMemo<ActiveLeg[]>(() => {
    if (!plan) return [];
    const direct = plan.direct[0];
    if (direct) return [{ routeId: direct.route.id, stopIds: direct.segment.map((s) => s.id) }];
    const transfer = plan.transfers[0];
    if (!transfer) return [];
    return [transfer.first, transfer.second].map((leg) => ({
      routeId: leg.route.id,
      stopIds: leg.segment.map((s) => s.id),
    }));
  }, [plan]);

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
            GLA University &amp; Mathura Smart Transit
          </p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Plan Journey</h1>
          <p className="mt-2 text-sm text-hero-muted sm:text-base">
            Pick where you are and where you're going. We'll match curated shared-auto and bus routes around GLA
            University, Vrindavan and Mathura.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <StaticScheduleBadge />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success px-3 py-1 text-xs font-bold text-success-foreground">
              {db.stops.length} stops
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-blue px-3 py-1 text-xs font-bold text-hero-foreground">
              {db.routes.length} routes
            </span>
          </div>
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-5">
          <form onSubmit={onSubmit} noValidate className="surface p-4 sm:p-5" aria-label="Journey planner">
            <div className="relative space-y-3">
              <StopSelect
                label="From"
                placeholder="Choose origin stop"
                stops={db.stops}
                value={fromId}
                onChange={(id) => {
                  setFromId(id);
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
                placeholder="Choose destination stop"
                stops={db.stops}
                value={toId}
                onChange={(id) => {
                  setToId(id);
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

            <button type="submit" className={`${primaryButton} mt-4 w-full`}>
              <Search className="size-4" aria-hidden="true" />
              Find Routes
            </button>

            <div className="mt-4 border-t border-border pt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Quick presets</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setFromId(preset.from);
                      setToId(preset.to);
                      runSearch(preset.from, preset.to);
                    }}
                    className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </form>

          <section aria-labelledby="results-title" aria-live="polite" className="space-y-3">
            <h2 id="results-title" className="text-lg font-bold text-foreground">
              {plan && fromStop && toStop ? `${fromStop.name} → ${toStop.name}` : "Results"}
            </h2>
            {!plan && (
              <p className="surface p-5 text-sm text-muted-foreground">
                Choose two stops and press <strong className="text-foreground">Find Routes</strong>, or tap a quick
                preset to see matching routes here.
              </p>
            )}
            {plan && plan.direct.length > 0 && (
              <>
                <p className="text-sm font-medium text-muted-foreground">
                  {plan.direct.length} direct route{plan.direct.length === 1 ? "" : "s"} found
                </p>
                {plan.direct.map((match) => (
                  <DirectResultCard key={match.route.id} match={match} />
                ))}
              </>
            )}
            {plan && plan.direct.length === 0 && (
              <>
                <p
                  data-testid="no-direct"
                  className="flex items-start gap-2 rounded-2xl border border-pill-foreground/20 bg-pill p-4 text-sm font-semibold text-pill-foreground"
                >
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>
                    {NO_DIRECT_MESSAGE}
                    {plan.transfers.length > 0
                      ? " — showing the best 1-transfer interchange instead."
                      : ". No 1-transfer option exists in the curated network either."}
                  </span>
                </p>
                {plan.transfers.map((match) => (
                  <TransferResultCard key={`${match.first.route.id}-${match.second.route.id}`} match={match} />
                ))}
              </>
            )}
          </section>
        </div>

        <div className="min-w-0 space-y-6 lg:col-span-7">
          <NetworkMap
            fromId={fromId}
            toId={toId}
            activeLegs={activeLegs}
            onSetFrom={(id) => {
              setFromId(id);
              setError(null);
            }}
            onSetTo={(id) => {
              setToId(id);
              setError(null);
            }}
          />
          <AssistantPanel fromId={fromId} toId={toId} />
        </div>
      </div>
    </div>
  );
}
