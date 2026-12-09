import type {
  NewDepartureInput,
  NewRouteInput,
  NewStopInput,
  TransitDb,
  Weekday,
} from "@/types";
import { WEEKDAYS } from "@/types";
import { isValidTime } from "@/utils/schedule";

/**
 * Pure constraint helpers: they enforce the same NOT NULL / FK / UNIQUE rules as
 * the Postgres schema, so a bad write is rejected with a readable message before
 * it is sent to the database. No I/O here — safe to import in tests.
 */
export class ConstraintError extends Error {}

const clean = (value: string) => value.trim().replace(/\s+/g, " ");

function nextId(prefix: string, ids: string[], pad: number): string {
  const max = ids.reduce((acc, id) => {
    const n = Number(id.replace(/\D/g, ""));
    return Number.isFinite(n) && n > acc ? n : acc;
  }, 0);
  return `${prefix}${String(max + 1).padStart(pad, "0")}`;
}

export function insertStop(db: TransitDb, input: NewStopInput): TransitDb {
  const name = clean(input.name);
  const landmark = clean(input.landmark);
  if (!name) throw new ConstraintError("Stop name is required (NOT NULL)");
  if (name.length > 60 || landmark.length > 60) throw new ConstraintError("Stop name and landmark can be at most 60 characters");
  if (!landmark) throw new ConstraintError("Landmark is required (NOT NULL)");
  if (db.stops.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
    throw new ConstraintError(`A stop named "${name}" already exists`);
  }
  const id = nextId("s", db.stops.map((s) => s.id), 2);
  return { ...db, stops: [...db.stops, { id, name, landmark }] };
}

export function insertRoute(db: TransitDb, input: NewRouteInput): TransitDb {
  const label = clean(input.label);
  const fare_note = clean(input.fare_note);
  if (!label) throw new ConstraintError("Route label is required (NOT NULL)");
  if (!fare_note) throw new ConstraintError("Fare note is required (NOT NULL)");
  if (label.length > 80) throw new ConstraintError("Route label can be at most 80 characters");
  if (input.stop_ids.length < 2) {
    throw new ConstraintError("A route needs at least 2 stops in order");
  }
  if (new Set(input.stop_ids).size !== input.stop_ids.length) {
    throw new ConstraintError("A stop can appear only once per route — UNIQUE(route_id, stop_id)");
  }
  for (const stopId of input.stop_ids) {
    if (!db.stops.some((s) => s.id === stopId)) {
      throw new ConstraintError(`Unknown stop "${stopId}" — FK route_stops.stop_id → stops.id`);
    }
  }
  const id = nextId("r", db.routes.map((r) => r.id), 1);
  return {
    ...db,
    routes: [...db.routes, { id, label, fare_note }],
    route_stops: [
      ...db.route_stops,
      ...input.stop_ids.map((stop_id, index) => ({ route_id: id, stop_id, sequence: index + 1 })),
    ],
  };
}

export function insertDepartures(
  db: TransitDb,
  input: NewDepartureInput,
): { db: TransitDb; added: number } {
  if (!db.routes.some((r) => r.id === input.route_id)) {
    throw new ConstraintError("Unknown route — FK departures.route_id → routes.id");
  }
  if (!isValidTime(input.time)) throw new ConstraintError("Time must be in 24-hour HH:MM format");
  const days = input.weekdays.filter((d): d is Weekday => WEEKDAYS.includes(d));
  if (days.length === 0) throw new ConstraintError("Pick at least one weekday (Mon–Sun)");
  const fresh = days
    .filter(
      (weekday) =>
        !db.departures.some(
          (d) => d.route_id === input.route_id && d.weekday === weekday && d.time === input.time,
        ),
    )
    .map((weekday) => ({ route_id: input.route_id, weekday, time: input.time }));
  if (fresh.length === 0) throw new ConstraintError("That departure slot already exists");
  return { db: { ...db, departures: [...db.departures, ...fresh] }, added: fresh.length };
}

/** Enforces UNIQUE(user_id, route_id): toggling never creates a duplicate row. */
export function toggleFavouriteRow(
  db: TransitDb,
  userId: string,
  routeId: string,
): { db: TransitDb; saved: boolean } {
  if (!userId) throw new ConstraintError("user_id is required (NOT NULL)");
  if (!db.routes.some((r) => r.id === routeId)) {
    throw new ConstraintError("Unknown route — FK favourites.route_id → routes.id");
  }
  const exists = db.favourites.some((f) => f.user_id === userId && f.route_id === routeId);
  const favourites = exists
    ? db.favourites.filter((f) => !(f.user_id === userId && f.route_id === routeId))
    : [...db.favourites, { user_id: userId, route_id: routeId }];
  return { db: { ...db, favourites }, saved: !exists };
}

