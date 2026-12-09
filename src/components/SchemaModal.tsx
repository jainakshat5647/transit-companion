import { Database } from "lucide-react";

import { useTransit } from "@/components/TransitProvider";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

interface TableSpec {
  name: "stops" | "routes" | "route_stops" | "departures" | "favourites";
  columns: { name: string; rule: string }[];
  keys: string[];
}

const TABLES: TableSpec[] = [
  {
    name: "stops",
    columns: [
      { name: "id", rule: "TEXT PK" },
      { name: "name", rule: "TEXT NOT NULL" },
      { name: "landmark", rule: "TEXT NOT NULL" },
    ],
    keys: ["PRIMARY KEY (id)"],
  },
  {
    name: "routes",
    columns: [
      { name: "id", rule: "TEXT PK" },
      { name: "label", rule: "TEXT NOT NULL" },
      { name: "fare_note", rule: "TEXT NOT NULL" },
    ],
    keys: ["PRIMARY KEY (id)"],
  },
  {
    name: "route_stops",
    columns: [
      { name: "id", rule: "SERIAL PK" },
      { name: "route_id", rule: "FK → routes.id" },
      { name: "stop_id", rule: "FK → stops.id" },
      { name: "sequence", rule: "INT NOT NULL" },
    ],
    keys: ["UNIQUE (route_id, sequence)", "UNIQUE (route_id, stop_id)", "Sequence gives strict directional order 1, 2, 3…"],
  },
  {
    name: "departures",
    columns: [
      { name: "id", rule: "SERIAL PK" },
      { name: "route_id", rule: "FK → routes.id" },
      { name: "weekday", rule: "TEXT Mon–Sun" },
      { name: "time", rule: "TEXT HH:MM" },
    ],
    keys: ["UNIQUE (route_id, weekday, time)", "Static reference slots, 06:30–20:30"],
  },
  {
    name: "favourites",
    columns: [
      { name: "id", rule: "SERIAL PK" },
      { name: "user_id", rule: "TEXT NOT NULL" },
      { name: "route_id", rule: "FK → routes.id" },
    ],
    keys: ["UNIQUE (user_id, route_id)", "RLS: each visitor reads and changes only their own rows"],
  },
];

export function SchemaModal() {
  const { db, dbStatus, refresh } = useTransit();
  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) void refresh();
      }}
    >
      <DialogTrigger className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm font-semibold text-foreground hover:bg-accent">
        <Database className="size-4 text-primary" aria-hidden="true" />
        System Schema &amp; Viva Info
      </DialogTrigger>
      <DialogContent className="max-h-[88vh] max-w-3xl overflow-y-auto rounded-2xl bg-card">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-foreground">System Schema &amp; Viva Info</DialogTitle>
          <DialogDescription>
            5 normalized PostgreSQL tables with Row Level Security. Row counts are read live from the online
            database each time this window opens.
          </DialogDescription>
        </DialogHeader>

        <p
          data-testid="db-status"
          className={
            dbStatus === "live"
              ? "inline-flex w-fit items-center gap-2 rounded-full border border-success/40 bg-success-soft px-3 py-1 text-xs font-bold text-success-strong"
              : "inline-flex w-fit items-center gap-2 rounded-full border border-pill-foreground/25 bg-pill px-3 py-1 text-xs font-bold text-pill-foreground"
          }
        >
          <span className={dbStatus === "live" ? "size-2 rounded-full bg-success" : "size-2 rounded-full bg-pill-foreground"} />
          {dbStatus === "live"
            ? "Connected — live database row counts"
            : dbStatus === "loading"
              ? "Connecting to the online database…"
              : "Database unreachable — showing the built-in reference copy"}
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          {TABLES.map((table) => (
            <section key={table.name} className="rounded-xl border border-border bg-background p-3" data-testid={`schema-${table.name}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-mono text-sm font-bold text-foreground">{table.name}</h3>
                <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-bold text-success-strong">
                  {db[table.name].length} {table.name === "favourites" ? "rows (yours)" : "rows"}
                </span>
              </div>
              <ul className="mt-2 space-y-1">
                {table.columns.map((column) => (
                  <li key={column.name} className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-foreground">{column.name}</span>
                    <span className="rounded-md bg-primary-soft px-1.5 py-0.5 font-semibold text-primary">{column.rule}</span>
                  </li>
                ))}
              </ul>
              <ul className="mt-2 space-y-0.5 border-t border-border pt-2 text-xs text-muted-foreground">
                {table.keys.map((key) => (
                  <li key={key}>{key}</li>
                ))}
              </ul>
            </section>
          ))}
          <section className="rounded-xl border border-border bg-background p-3">
            <h3 className="text-sm font-bold text-foreground">Relationships</h3>
            <pre className="mt-2 overflow-x-auto font-mono text-xs leading-relaxed text-muted-foreground">{`stops 1 ──< route_stops >── 1 routes
routes 1 ──< departures
routes 1 ──< favourites
(all FKs ON DELETE CASCADE)`}</pre>
            <h3 className="mt-3 text-sm font-bold text-foreground">Row Level Security</h3>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
              <li>Network tables: public SELECT, INSERT for the demo Admin Portal.</li>
              <li>favourites: SELECT / INSERT / DELETE only where user_id matches the visitor's own key.</li>
            </ul>
          </section>
        </div>

        <section className="rounded-xl bg-pill p-3 text-sm text-pill-foreground">
          <h3 className="font-bold">Compliance notes</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>
              <strong>Static Schedule:</strong> every timetable and countdown is computed from curated reference
              timings in <code>departures</code>. There is no GPS tracking and no real-time bus location.
            </li>
            <li>
              <strong>Labelled Mock AI:</strong> the route helper is a deterministic rule engine over these 5 tables.
              No AI model is called.
            </li>
            <li>
              <strong>Demo sign-in:</strong> roles and sign-in are simulated in this browser; no real accounts are
              created and no passwords are stored. Saved routes are keyed to a random id for this browser, never
              to an email or phone number.
            </li>
          </ul>
        </section>

        <section className="text-xs text-muted-foreground">
          <h3 className="text-sm font-bold text-foreground">Algorithms</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Direct match: routes holding both stops where sequence(from) &lt; sequence(to).</li>
            <li>1-transfer fallback: common stop T with sequence(R1, from) &lt; sequence(R1, T) and sequence(R2, T) &lt; sequence(R2, to).</li>
            <li>Countdown: local time vs today's departures, rolling to the next day after hours.</li>
          </ul>
        </section>
      </DialogContent>
    </Dialog>
  );
}
