import { createSeedDb } from "@/data/seed";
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
 * Data-access layer. UI code only talks to `TransitRepository`, so swapping the
 * localStorage adapter for a Supabase one means re-implementing this interface
 * (each method maps to one table query) without touching pages or algorithms.
 *
 * The pure `insert*` helpers enforce the same NOT NULL / FK / UNIQUE rules the
 * Postgres schema would.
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

export interface TransitRepository {
  load(): TransitDb;
  addStop(input: NewStopInput): TransitDb;
  addRoute(input: NewRouteInput): TransitDb;
  addDepartures(input: NewDepartureInput): { db: TransitDb; added: number };
  toggleFavourite(userId: string, routeId: string): { db: TransitDb; saved: boolean };
  resetNetwork(): TransitDb;
}

const NETWORK_KEY = "pth.network.v1";
const FAVOURITES_KEY = "pth.favourites.v1";

function readJson(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked: the session keeps working in memory
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function createLocalStorageRepository(): TransitRepository {
  const load = (): TransitDb => {
    const seed = createSeedDb();
    const network = readJson(NETWORK_KEY);
    const favourites = readJson(FAVOURITES_KEY);
    const db: TransitDb =
      isRecord(network) &&
      Array.isArray(network["stops"]) &&
      Array.isArray(network["routes"]) &&
      Array.isArray(network["route_stops"]) &&
      Array.isArray(network["departures"])
        ? {
            stops: network["stops"] as TransitDb["stops"],
            routes: network["routes"] as TransitDb["routes"],
            route_stops: network["route_stops"] as TransitDb["route_stops"],
            departures: network["departures"] as TransitDb["departures"],
            favourites: [],
          }
        : seed;
    const rows = Array.isArray(favourites) ? (favourites as TransitDb["favourites"]) : [];
    db.favourites = rows.filter(
      (f) => isRecord(f) && typeof f.user_id === "string" && db.routes.some((r) => r.id === f.route_id),
    );
    return db;
  };

  const save = (db: TransitDb): TransitDb => {
    const { favourites, ...network } = db;
    writeJson(NETWORK_KEY, network);
    writeJson(FAVOURITES_KEY, favourites);
    return db;
  };

  return {
    load,
    addStop: (input) => save(insertStop(load(), input)),
    addRoute: (input) => save(insertRoute(load(), input)),
    addDepartures: (input) => {
      const result = insertDepartures(load(), input);
      save(result.db);
      return result;
    },
    toggleFavourite: (userId, routeId) => {
      const result = toggleFavouriteRow(load(), userId, routeId);
      save(result.db);
      return result;
    },
    resetNetwork: () => {
      const current = load();
      const seed = createSeedDb();
      seed.favourites = current.favourites.filter((f) => seed.routes.some((r) => r.id === f.route_id));
      return save(seed);
    },
  };
}

export const transitRepository: TransitRepository = createLocalStorageRepository();
