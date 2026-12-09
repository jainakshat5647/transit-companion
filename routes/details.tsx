import { createFileRoute, Link } from "@tanstack/react-router";
import { Users } from "lucide-react";
import { useState } from "react";

import { Countdown, FarePill, StaticScheduleBadge } from "@/components/Badges";
import { CopyWhatsAppButton, primaryButton, SaveButton } from "@/components/RouteActions";
import { useTransit } from "@/components/TransitProvider";
import { useNow } from "@/hooks/use-now";
import { cn } from "@/lib/utils";
import { WEEKDAYS, type Weekday } from "@/types";
import { splitFare } from "@/utils/fares";
import { routeColor } from "@/utils/mapLayout";
import { getRouteStops } from "@/utils/routing";
import { departuresFor, getNextDeparture, minutesOfDay, weekdayOf } from "@/utils/schedule";
import { pageMeta } from "@/utils/seo";

interface DetailsSearch {
  route?: string;
}

export const Route = createFileRoute("/details")({
  validateSearch: (search: Record<string, unknown>): DetailsSearch => {
    const route = search["route"];
    return typeof route === "string" && route ? { route } : {};
  },
  head: () =>
    pageMeta(
      "Route Details — Public Transport Helper",
      "Stop-by-stop timeline, group fare split and Mon–Sun static timetable for every curated transit route.",
    ),
  component: DetailsPage,
});

function DetailsPage() {
  const { allCitiesDb: db } = useTransit();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const now = useNow();
  const [riders, setRiders] = useState(2);
  const [pickedDay, setPickedDay] = useState<Weekday | null>(null);

  const route = db.routes.find((r) => r.id === search.route) ?? db.routes[0];
  if (!route) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 text-center">
        <h1 className="text-2xl font-extrabold text-foreground">Route Details</h1>
        <p className="mt-2 text-muted-foreground">No routes are available yet.</p>
        <Link to="/" className={`${primaryButton} mt-4`}>
          Plan Journey
        </Link>
      </div>
    );
  }

  const stops = getRouteStops(db, route.id);
  const color = routeColor(db.routes.findIndex((r) => r.id === route.id));
  const split = splitFare(route.fare_note, riders);
  const today = now ? weekdayOf(now) : null;
  const day: Weekday = pickedDay ?? today ?? "Mon";
  const times = departuresFor(db, route.id, day);
  const next = now ? getNextDeparture(db, route.id, now) : null;
  const nowMinutes = now ? now.getHours() * 60 + now.getMinutes() : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">Route Details</h1>
          <p className="mt-1 text-sm text-muted-foreground">Stops in order, fares and the full weekly timetable.</p>
        </div>
        <StaticScheduleBadge />
      </div>

      <div className="surface mt-6 p-4 sm:p-5">
        <label htmlFor="route-switcher" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Route
        </label>
        <select
          id="route-switcher"
          value={route.id}
          onChange={(event) => {
            setPickedDay(null);
            void navigate({ to: ".", search: { route: event.target.value } });
          }}
          className="mt-1.5 block w-full rounded-xl border border-input bg-card px-3 py-2.5 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {db.routes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <FarePill note={route.fare_note} />
          <Countdown routeId={route.id} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <SaveButton route={route} />
          <CopyWhatsAppButton route={route} />
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <section className="surface min-w-0 p-4 sm:p-5 lg:col-span-5" aria-labelledby="timeline-title">
          <h2 id="timeline-title" className="text-lg font-bold text-foreground">
            Stop timeline
          </h2>
          <p className="text-xs text-muted-foreground">{stops.length} stops in travel order</p>
          <ol className="mt-4" data-testid="stop-timeline">
            {stops.map((stop, index) => (
              <li key={stop.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
                <div className="flex flex-col items-center">
                  <span
                    className="grid size-8 shrink-0 place-items-center rounded-full border-[3px] bg-card text-xs font-extrabold text-foreground"
                    style={{ borderColor: color }}
                  >
                    {index + 1}
                  </span>
                  {index < stops.length - 1 && (
                    <span className="w-1 grow rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                  )}
                </div>
                <div className={cn("min-w-0", index < stops.length - 1 ? "pb-5" : "pb-0")}>
                  <p className="text-sm font-bold leading-8 text-foreground">{stop.name}</p>
                  <p className="-mt-1 text-xs text-muted-foreground">
                    {stop.landmark}
                    {index === 0 && " • Start"}
                    {index === stops.length - 1 && " • Last stop"}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <div className="min-w-0 space-y-6 lg:col-span-7">
          <section className="surface p-4 sm:p-5" aria-labelledby="split-title">
            <h2 id="split-title" className="flex items-center gap-2 text-lg font-bold text-foreground">
              <Users className="size-5 text-primary" aria-hidden="true" />
              Student Group Fare Split (1–4 riders)
            </h2>
            <div role="group" aria-label="Number of riders" className="mt-3 inline-flex rounded-xl border border-border bg-background p-1">
              {[1, 2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={riders === n}
                  aria-label={`${n} rider${n === 1 ? "" : "s"}`}
                  onClick={() => setRiders(n)}
                  className={cn(
                    "size-10 rounded-lg text-sm font-bold transition-colors",
                    riders === n ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent",
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div
                className={cn(
                  "rounded-xl border p-4",
                  split.cheaper === "shared" ? "border-success bg-success-soft" : "border-border bg-background",
                )}
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Shared auto / bus</p>
                <p className="mt-1 text-2xl font-extrabold text-foreground" data-testid="shared-per-person">
                  {split.sharedPerPerson === null ? "—" : `₹${split.sharedPerPerson}`}
                  <span className="text-sm font-semibold text-muted-foreground"> / person</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {split.sharedTotal === null ? "No shared fare listed" : `Group total ₹${split.sharedTotal} for ${split.riders}`}
                </p>
              </div>
              <div
                className={cn(
                  "rounded-xl border p-4",
                  split.cheaper === "reserved" ? "border-success bg-success-soft" : "border-border bg-background",
                )}
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Reserved auto split</p>
                <p className="mt-1 text-2xl font-extrabold text-foreground" data-testid="reserved-per-person">
                  {split.reservedPerPerson === null ? "—" : `₹${split.reservedPerPerson}`}
                  <span className="text-sm font-semibold text-muted-foreground"> / person</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {split.reservedTotal === null
                    ? "No reserved fare listed"
                    : `Whole auto ₹${split.reservedTotal} ÷ ${split.riders}, rounded up`}
                </p>
              </div>
            </div>
            {split.cheaper && (
              <p className="mt-3 text-sm font-semibold text-success-strong">
                {split.cheaper === "equal"
                  ? "Both options cost the same per person."
                  : split.cheaper === "shared"
                    ? "Shared seats are cheaper per person for this group."
                    : "Reserving one auto is cheaper per person for this group."}
              </p>
            )}
            <p className="mt-1 text-xs text-muted-foreground">Reference fares only — confirm with the driver before boarding.</p>
          </section>

          <section className="surface p-4 sm:p-5" aria-labelledby="timetable-title">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="timetable-title" className="text-lg font-bold text-foreground">
                Weekly timetable
              </h2>
              <StaticScheduleBadge />
            </div>
            <div role="tablist" aria-label="Weekday" className="mt-3 flex gap-1 overflow-x-auto rounded-xl border border-border bg-background p-1">
              {WEEKDAYS.map((weekday) => (
                <button
                  key={weekday}
                  type="button"
                  role="tab"
                  aria-selected={day === weekday}
                  onClick={() => setPickedDay(weekday)}
                  className={cn(
                    "min-w-12 flex-1 rounded-lg px-2 py-2 text-sm font-bold transition-colors",
                    day === weekday ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent",
                  )}
                >
                  {weekday}
                  {today === weekday && <span className="block text-[10px] font-semibold leading-none opacity-80">Today</span>}
                </button>
              ))}
            </div>
            <div role="tabpanel" aria-label={`${day} departures`} className="mt-4">
              {times.length === 0 ? (
                <p className="text-sm text-muted-foreground">No static departures listed for {day}.</p>
              ) : (
                <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {times.map((time) => {
                    const isNext = next !== null && next.weekday === day && next.time === time && next.dayOffset < 7;
                    const isPast = today === day && nowMinutes !== null && minutesOfDay(time) < nowMinutes;
                    return (
                      <li
                        key={time}
                        data-next={isNext ? "true" : undefined}
                        className={cn(
                          "rounded-xl border px-2 py-2 text-center text-sm font-bold tabular-nums",
                          isNext
                            ? "border-success bg-success text-success-foreground"
                            : isPast
                              ? "border-border bg-background text-muted-foreground line-through decoration-1"
                              : "border-border bg-background text-foreground",
                        )}
                      >
                        {time}
                        {isNext && <span className="block text-[10px] font-extrabold uppercase leading-tight">Next</span>}
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="mt-4">
                <Countdown routeId={route.id} />
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
