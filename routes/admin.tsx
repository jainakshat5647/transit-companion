import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, CloudUpload, Lock, Plus, X } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { StaticScheduleBadge } from "@/components/Badges";
import { actionButton, primaryButton } from "@/components/RouteActions";
import { useTransit } from "@/components/TransitProvider";
import { WEEKDAYS, type Weekday } from "@/types";
import { buildFareNote } from "@/utils/fares";
import { pageMeta } from "@/utils/seo";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      ...pageMeta("Admin Portal — Public Transport Helper", "Builder tools to add stops, routes, fares and static departures.").meta,
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

const field =
  "mt-1.5 block w-full rounded-xl border border-input bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const labelText = "text-xs font-semibold uppercase tracking-wide text-muted-foreground";

function Panel({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="surface p-4 sm:p-5">
      <h2 className="text-lg font-bold text-foreground">{title}</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

const fail = (error: unknown) =>
  toast.error(error instanceof Error ? error.message : "Something went wrong — nothing was saved");

function AdminPage() {
  const { liveNetworkDb: db, dbStatus, session, ready, addStop, addRoute, addDepartures } = useTransit();
  const [busy, setBusy] = useState(false);

  const [stopName, setStopName] = useState("");
  const [stopLandmark, setStopLandmark] = useState("");

  const [routeLabel, setRouteLabel] = useState("");
  const [sharedFare, setSharedFare] = useState("");
  const [reservedFare, setReservedFare] = useState("");
  const [routeStops, setRouteStops] = useState<string[]>([]);
  const [stopToAdd, setStopToAdd] = useState("");

  const [depRoute, setDepRoute] = useState("");
  const [depDay, setDepDay] = useState<Weekday | "all">("all");
  const [depTime, setDepTime] = useState("");

  if (!ready) {
    return <p className="mx-auto max-w-3xl px-4 py-16 text-center text-muted-foreground">Checking your role…</p>;
  }

  if (session.role !== "builder") {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="surface flex flex-col items-center p-8 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">
            <Lock className="size-7" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-extrabold text-foreground">Admin Portal is for Builders</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Switch to the Builder / Admin role to add stops, routes and departures. One click with the demo account.
          </p>
          <Link to="/auth" className={`${primaryButton} mt-5`}>
            Sign In / Switch Role
          </Link>
        </div>
      </div>
    );
  }

  const onAddStop = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await addStop({ name: stopName, landmark: stopLandmark });
      toast.success("Stop added", { description: `${stopName.trim()} now appears on the map and planner.` });
      setStopName("");
      setStopLandmark("");
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const onAddRoute = async (event: FormEvent) => {
    event.preventDefault();
    const shared = Number(sharedFare);
    const reserved = Number(reservedFare);
    if (!Number.isInteger(shared) || shared <= 0 || !Number.isInteger(reserved) || reserved <= 0) {
      toast.error("Enter both fares as whole rupee amounts above 0");
      return;
    }
    setBusy(true);
    try {
      await addRoute({ label: routeLabel, fare_note: buildFareNote(shared, reserved), stop_ids: routeStops });
      toast.success("Route added", { description: "Add departures below so it shows a countdown." });
      setRouteLabel("");
      setSharedFare("");
      setReservedFare("");
      setRouteStops([]);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const onAddDeparture = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const added = await addDepartures({
        route_id: depRoute || (db.routes[0]?.id ?? ""),
        weekdays: depDay === "all" ? [...WEEKDAYS] : [depDay],
        time: depTime,
      });
      toast.success(`Added ${added} static departure${added === 1 ? "" : "s"} at ${depTime}`);
      setDepTime("");
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const move = (index: number, delta: number) => {
    setRouteStops((current) => {
      const next = [...current];
      const a = next[index];
      const b = next[index + delta];
      if (a === undefined || b === undefined) return current;
      next[index] = b;
      next[index + delta] = a;
      return next;
    });
  };

  const availableStops = db.stops.filter((s) => !routeStops.includes(s.id));
  const counts: [string, number][] = [
    ["stops", db.stops.length],
    ["routes", db.routes.length],
    ["route_stops", db.route_stops.length],
    ["departures", db.departures.length],
    ["favourites (yours)", db.favourites.length],
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">Admin Portal</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Changes are saved to the shared online database and appear on the map, directory and planner for every
            visitor.
          </p>
        </div>
        <StaticScheduleBadge />
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {counts.map(([name, count]) => (
          <div key={name} className="surface card-lift p-3">
            <dt className="font-mono text-xs text-muted-foreground">{name}</dt>
            <dd className="text-2xl font-extrabold text-foreground" data-testid={`count-${name.split(" ")[0] ?? name}`}>
              {count}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel title="Add a stop" hint="New stops appear on the map and in both planner dropdowns.">
          <form onSubmit={onAddStop} className="space-y-3">
            <label className="block">
              <span className={labelText}>Stop name</span>
              <input value={stopName} onChange={(e) => setStopName(e.target.value)} required maxLength={60} placeholder="e.g. Central Metro Gate" className={field} />
            </label>
            <label className="block">
              <span className={labelText}>Landmark</span>
              <input value={stopLandmark} onChange={(e) => setStopLandmark(e.target.value)} required maxLength={60} placeholder="e.g. Station Road Crossing" className={field} />
            </label>
            <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>
              <Plus className="size-4" aria-hidden="true" />
              Add Stop
            </button>
          </form>
        </Panel>

        <Panel title="Add a route & fares" hint="Pick stops in travel order — the order becomes sequence 1, 2, 3…">
          <form onSubmit={onAddRoute} className="space-y-3">
            <label className="block">
              <span className={labelText}>Route label</span>
              <input value={routeLabel} onChange={(e) => setRouteLabel(e.target.value)} required maxLength={80} placeholder="e.g. Route 7 • City Hub → Central Station" className={field} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className={labelText}>Shared fare (₹)</span>
                <input value={sharedFare} onChange={(e) => setSharedFare(e.target.value)} required type="number" min={1} max={999} step={1} inputMode="numeric" placeholder="30" className={field} />
              </label>
              <label className="block">
                <span className={labelText}>Reserved auto (₹)</span>
                <input value={reservedFare} onChange={(e) => setReservedFare(e.target.value)} required type="number" min={1} max={9999} step={1} inputMode="numeric" placeholder="250" className={field} />
              </label>
            </div>
            <div>
              <label htmlFor="route-stop-picker" className={labelText}>
                Stops in order
              </label>
              <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <select id="route-stop-picker" value={stopToAdd} onChange={(e) => setStopToAdd(e.target.value)} className={`${field} mt-0`}>
                  <option value="">Choose a stop…</option>
                  {availableStops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (stopToAdd) {
                      setRouteStops((current) => [...current, stopToAdd]);
                      setStopToAdd("");
                    }
                  }}
                  className={actionButton}
                >
                  Add to route
                </button>
              </div>
              <ol className="mt-2 space-y-1.5" aria-label="Selected route stops">
                {routeStops.length === 0 && <li className="text-xs text-muted-foreground">No stops yet — add at least 2.</li>}
                {routeStops.map((id, index) => (
                  <li key={id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-border bg-background px-2 py-1.5 text-sm">
                    <span className="grid size-6 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{index + 1}</span>
                    <span className="truncate font-medium text-foreground">{db.stops.find((s) => s.id === id)?.name ?? id}</span>
                    <span className="flex gap-0.5">
                      <button type="button" aria-label="Move stop up" disabled={index === 0} onClick={() => move(index, -1)} className="rounded p-1 text-muted-foreground hover:bg-accent disabled:opacity-30">
                        <ArrowUp className="size-4" aria-hidden="true" />
                      </button>
                      <button type="button" aria-label="Move stop down" disabled={index === routeStops.length - 1} onClick={() => move(index, 1)} className="rounded p-1 text-muted-foreground hover:bg-accent disabled:opacity-30">
                        <ArrowDown className="size-4" aria-hidden="true" />
                      </button>
                      <button type="button" aria-label="Remove stop from route" onClick={() => setRouteStops((c) => c.filter((s) => s !== id))} className="rounded p-1 text-destructive hover:bg-destructive/10">
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>
              <Plus className="size-4" aria-hidden="true" />
              Add Route
            </button>
          </form>
        </Panel>

        <Panel title="Add a static departure" hint="Reference timings only — these are never live positions.">
          <form onSubmit={onAddDeparture} className="space-y-3">
            <div>
              <label htmlFor="dep-route" className={labelText}>
                Route
              </label>
              <select id="dep-route" value={depRoute || (db.routes[0]?.id ?? "")} onChange={(e) => setDepRoute(e.target.value)} className={field}>
                {db.routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="dep-day" className={labelText}>
                  Weekday
                </label>
                <select id="dep-day" value={depDay} onChange={(e) => setDepDay(e.target.value as Weekday | "all")} className={field}>
                  <option value="all">Every day</option>
                  {WEEKDAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <label className="block">
                <span className={labelText}>Time (HH:MM)</span>
                <input value={depTime} onChange={(e) => setDepTime(e.target.value)} required type="time" className={field} />
              </label>
            </div>
            <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>
              <Plus className="size-4" aria-hidden="true" />
              Add Departure
            </button>
          </form>
        </Panel>
      </div>

      <div className="surface mt-6 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 p-4">
        <CloudUpload className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
        <p className="min-w-0 text-sm text-muted-foreground" data-testid="admin-db-note">
          {dbStatus === "live"
            ? "Connected to the online database. New stops, routes and departures are permanent and shared — the portal can add rows but cannot edit or delete them."
            : dbStatus === "loading"
              ? "Connecting to the online database…"
              : "Using pre-seeded local fallback storage. New stops, routes and departures are saved locally in this browser."}
        </p>
      </div>
    </div>
  );
}
