/**
 * Strict relational models — mirrors the 5 normalized tables exactly.
 * Column names use snake_case so rows map 1:1 onto Supabase/Postgres tables.
 */

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/** stops(id PK, name NOT NULL, landmark NOT NULL) */
export interface Stop {
  id: string;
  name: string;
  landmark: string;
}

/** routes(id PK, label NOT NULL, fare_note NOT NULL) */
export interface Route {
  id: string;
  label: string;
  fare_note: string;
}

/** route_stops(route_id FK, stop_id FK, sequence) — UNIQUE(route_id, sequence), UNIQUE(route_id, stop_id) */
export interface RouteStop {
  route_id: string;
  stop_id: string;
  sequence: number;
}

/** departures(route_id FK, weekday ENUM Mon-Sun, time HH:MM) */
export interface Departure {
  route_id: string;
  weekday: Weekday;
  time: string;
}

/** favourites(user_id NOT NULL, route_id FK) — UNIQUE(user_id, route_id) */
export interface Favourite {
  user_id: string;
  route_id: string;
}

export interface TransitDb {
  stops: Stop[];
  routes: Route[];
  route_stops: RouteStop[];
  departures: Departure[];
  favourites: Favourite[];
}

export type Role = "guest" | "student" | "builder";
export type SignInMethod = "guest" | "email" | "mobile" | "google" | "demo";

export interface Session {
  user_id: string;
  display_name: string;
  role: Role;
  method: SignInMethod;
}

export type Language = "en" | "hi";

export interface NewStopInput {
  name: string;
  landmark: string;
}

export interface NewRouteInput {
  label: string;
  fare_note: string;
  /** Ordered stop ids — becomes route_stops sequence 1, 2, 3… */
  stop_ids: string[];
}

export interface NewDepartureInput {
  route_id: string;
  weekdays: Weekday[];
  time: string;
}
