import { supabase } from "@/integrations/supabase/client";
import {
  ConstraintError,
  insertDepartures,
  insertRoute,
  insertStop,
} from "@/services/transitConstraints";
import type {
  Departure,
  Favourite,
  NewDepartureInput,
  NewRouteInput,
  NewStopInput,
  Route,
  RouteStop,
  Stop,
  TransitDb,
  Weekday,
} from "@/types";
import { WEEKDAYS } from "@/types";

/**
 * Data-access layer over the 5 Postgres tables. UI code only talks to
 * `TransitRepository` (through `useTransit()`); each method maps to plain table
 * queries, and every write is validated against fresh rows first.
 */

export type TransitNetwork = Omit<TransitDb, "favourites">;

export interface TransitRepository {
  loadNetwork(): Promise<TransitNetwork>;
  /** Favourites are scoped by the visitor's private key, sent as the `x-pth-user` header. */
  loadFavourites(userKey: string): Promise<Favourite[]>;
  addStop(input: NewStopInput): Promise<TransitNetwork>;
  addRoute(input: NewRouteInput): Promise<TransitNetwork>;
  addDepartures(input: NewDepartureInput): Promise<{ network: TransitNetwork; added: number }>;
  saveFavourite(userKey: string, routeId: string): Promise<void>;
  removeFavourite(userKey: string, routeId: string): Promise<void>;
}

const USER_KEY_HEADER = "x-pth-user";
const PAGE_SIZE = 1000;

interface DbError {
  code?: string;
  message: string;
}

function fail(error: DbError, duplicate: string): never {
  if (error.code === "23505") throw new ConstraintError(duplicate);
  if (error.code === "23503") throw new ConstraintError("That refers to a stop or route that no longer exists");
  if (error.code === "23514") throw new ConstraintError("The database rejected that value — check lengths and formats");
  console.error("[transit] database error", error.code, error.message);
  throw new Error("Couldn't reach the online database — nothing was saved. Please try again.");
}

/** Reads every row of a table page by page, so results are never cut at the API row limit. */
async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: DbError | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) {
      console.error("[transit] database read failed", error.code, error.message);
      throw new Error("Couldn't load the transit network from the online database");
    }
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

const idNumber = (id: string) => Number(id.replace(/\D/g, "")) || 0;
const byId = (a: { id: string }, b: { id: string }) => idNumber(a.id) - idNumber(b.id) || a.id.localeCompare(b.id);
const isWeekday = (value: string): value is Weekday => (WEEKDAYS as readonly string[]).includes(value);

async function loadNetwork(): Promise<TransitNetwork> {
  const [stops, routes, route_stops, departureRows] = await Promise.all([
    fetchAll<Stop>((from, to) => supabase.from("stops").select("id, name, landmark").order("id").range(from, to)),
    fetchAll<Route>((from, to) => supabase.from("routes").select("id, label, fare_note").order("id").range(from, to)),
    fetchAll<RouteStop>((from, to) =>
      supabase.from("route_stops").select("route_id, stop_id, sequence").order("id").range(from, to),
    ),
    fetchAll<{ route_id: string; weekday: string; time: string }>((from, to) =>
      supabase.from("departures").select("route_id, weekday, time").order("id").range(from, to),
    ),
  ]);
  const departures: Departure[] = departureRows.flatMap((row) =>
    isWeekday(row.weekday) ? [{ route_id: row.route_id, weekday: row.weekday, time: row.time }] : [],
  );
  return { stops: stops.sort(byId), routes: routes.sort(byId), route_stops, departures };
}

const withFavourites = (network: TransitNetwork): TransitDb => ({ ...network, favourites: [] });

function createSupabaseRepository(): TransitRepository {
  return {
    loadNetwork,

    loadFavourites: async (userKey) => {
      if (!userKey) return [];
      return fetchAll<Favourite>((from, to) =>
        supabase
          .from("favourites")
          .select("user_id, route_id")
          .eq("user_id", userKey)
          .order("id")
          .range(from, to)
          .setHeader(USER_KEY_HEADER, userKey),
      );
    },

    addStop: async (input) => {
      const current = await loadNetwork();
      const next = insertStop(withFavourites(current), input);
      const stop = next.stops.at(-1);
      if (!stop) throw new ConstraintError("Stop could not be created");
      const { error } = await supabase.from("stops").insert(stop);
      if (error) fail(error, `A stop named "${stop.name}" already exists`);
      return { ...current, stops: next.stops };
    },

    addRoute: async (input) => {
      const current = await loadNetwork();
      const next = insertRoute(withFavourites(current), input);
      const route = next.routes.at(-1);
      if (!route) throw new ConstraintError("Route could not be created");
      const rows = next.route_stops.filter((rs) => rs.route_id === route.id);
      const created = await supabase.from("routes").insert(route);
      if (created.error) fail(created.error, "Another route was just added — please try again");
      const linked = await supabase.from("route_stops").insert(rows);
      if (linked.error) fail(linked.error, "A stop can appear only once per route");
      return { ...current, routes: next.routes, route_stops: next.route_stops };
    },

    addDepartures: async (input) => {
      const current = await loadNetwork();
      const result = insertDepartures(withFavourites(current), input);
      const fresh = result.db.departures.slice(current.departures.length);
      const { error } = await supabase.from("departures").insert(fresh);
      if (error) fail(error, "That departure slot already exists");
      return { network: { ...current, departures: result.db.departures }, added: result.added };
    },

    saveFavourite: async (userKey, routeId) => {
      const { error } = await supabase
        .from("favourites")
        .insert({ user_id: userKey, route_id: routeId })
        .setHeader(USER_KEY_HEADER, userKey);
      // A duplicate means it is already saved: UNIQUE(user_id, route_id) did its job.
      if (error && error.code !== "23505") fail(error, "Route already saved");
    },

    removeFavourite: async (userKey, routeId) => {
      const { error } = await supabase
        .from("favourites")
        .delete()
        .eq("user_id", userKey)
        .eq("route_id", routeId)
        .setHeader(USER_KEY_HEADER, userKey);
      if (error) fail(error, "Route already removed");
    },
  };
}

export const transitRepository: TransitRepository = createSupabaseRepository();
