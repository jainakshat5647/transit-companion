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
      { name: "id", rule: "PK" },
      { name: "name", rule: "NOT NULL" },
      { name: "landmark", rule: "NOT NULL" },
    ],
    keys: ["PRIMARY KEY (id)"],
  },
  {
    name: "routes",
    columns: [
      { name: "id", rule: "PK" },
      { name: "label", rule: "NOT NULL" },
      { name: "fare_note", rule: "NOT NULL" },
    ],
    keys: ["PRIMARY KEY (id)"],
  },
  {
    name: "route_stops",
    columns: [
      { name: "route_id", rule: "FK → routes.id" },
      { name: "stop_id", rule: "FK → stops.id" },
      { name: "sequence", rule: "INT NOT NULL" },
    ],
    keys: ["UNIQUE (route_id, sequence)", "UNIQUE (route_id, stop_id)", "Sequence gives strict directional order 1, 2, 3…"],
  },
  {
    name: "departures",
    columns: [
      { name: "route_id", rule: "FK → routes.id" },
      { name: "weekday", rule: "ENUM Mon–Sun" },
      { name: "time", rule: "HH:MM" },
    ],
    keys: ["Static reference slots, 06:30–20:30"],
  },
  {
    name: "favourites",
    columns: [
      { name: "user_id", rule: "NOT NULL" },
      { name: "route_id", rule: "FK → routes.id" },
    ],
    keys: ["UNIQUE (user_id, route_id)", "Stored per user in this browser (localStorage), Supabase-ready"],
  },
];

export function SchemaModal() {
  const { db } = useTransit();
  return (
    <Dialog>
      <DialogTrigger className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm font-semibold text-foreground hover:bg-accent">
        <Database className="size-4 text-primary" aria-hidden="true" />
        System Schema &amp; Viva Info
      </DialogTrigger>
      <DialogContent className="max-h-[88vh] max-w-3xl overflow-y-auto rounded-2xl bg-card">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-foreground">System Schema &amp; Viva Info</DialogTitle>
          <DialogDescription>
            5 normalized relational tables with live row counts from the data currently loaded in this browser.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          {TABLES.map((table) => (
            <section key={table.name} className="rounded-xl border border-border bg-background p-3" data-testid={`schema-${table.name}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-mono text-sm font-bold text-foreground">{table.name}</h3>
                <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-bold text-success-strong">
                  {db[table.name].length} rows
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
routes 1 ──< favourites`}</pre>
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
              created and no passwords are stored.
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
