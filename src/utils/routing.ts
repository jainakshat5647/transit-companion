import type { Route, Stop, TransitDb } from "@/types";

export const ERR_EMPTY = "Please select both an origin and a destination stop";
export const ERR_SAME = "Origin and destination stops cannot be the same";
export const NO_DIRECT_MESSAGE = "No direct route found for this stop order";

/** Input validation matrix: block empty selections and identical stops. */
export function validateJourney(fromStopId: string, toStopId: string): string | null {
  if (!fromStopId || !toStopId) return ERR_EMPTY;
  if (fromStopId === toStopId) return ERR_SAME;
  return null;
}

/** sequence(R, stop) lookup, undefined when the stop is not on the route. */
export function sequenceOf(db: TransitDb, routeId: string, stopId: string): number | undefined {
  return db.route_stops.find((rs) => rs.route_id === routeId && rs.stop_id === stopId)?.sequence;
}

/** Ordered stops of a route (ascending sequence). */
export function getRouteStops(db: TransitDb, routeId: string): Stop[] {
  return db.route_stops
    .filter((rs) => rs.route_id === routeId)
    .sort((a, b) => a.sequence - b.sequence)
    .flatMap((rs) => {
      const stop = db.stops.find((s) => s.id === rs.stop_id);
      return stop ? [stop] : [];
    });
}

export function getRoutesThroughStop(db: TransitDb, stopId: string): Route[] {
  return db.routes.filter((r) => sequenceOf(db, r.id, stopId) !== undefined);
}

export interface DirectMatch {
  route: Route;
  fromSequence: number;
  toSequence: number;
  /** Ordered stops from origin to destination, inclusive. */
  segment: Stop[];
  intermediateStops: number;
}

function matchOnRoute(db: TransitDb, route: Route, fromId: string, toId: string): DirectMatch | null {
  const fromSequence = sequenceOf(db, route.id, fromId);
  const toSequence = sequenceOf(db, route.id, toId);
  if (fromSequence === undefined || toSequence === undefined) return null;
  if (fromSequence >= toSequence) return null;
  const segment = getRouteStops(db, route.id).filter((stop) => {
    const seq = sequenceOf(db, route.id, stop.id);
    return seq !== undefined && seq >= fromSequence && seq <= toSequence;
  });
  return {
    route,
    fromSequence,
    toSequence,
    segment,
    intermediateStops: Math.max(0, segment.length - 2),
  };
}

/**
 * Direct Route Matching: every route R holding both stops where
 * sequence(R, from) < sequence(R, to).
 */
export function findDirectRoutes(db: TransitDb, fromStopId: string, toStopId: string): DirectMatch[] {
  if (validateJourney(fromStopId, toStopId)) return [];
  return db.routes
    .flatMap((route) => {
      const match = matchOnRoute(db, route, fromStopId, toStopId);
      return match ? [match] : [];
    })
    .sort((a, b) => a.intermediateStops - b.intermediateStops);
}

export interface TransferMatch {
  first: DirectMatch;
  second: DirectMatch;
  transferStop: Stop;
  totalStops: number;
}

/**
 * Smart 1-Transfer Fallback: a common stop T with
 * sequence(R1, from) < sequence(R1, T) and sequence(R2, T) < sequence(R2, to).
 */
export function findTransferRoutes(
  db: TransitDb,
  fromStopId: string,
  toStopId: string,
  limit = 3,
): TransferMatch[] {
  if (validateJourney(fromStopId, toStopId)) return [];
  const best = new Map<string, TransferMatch>();
  for (const r1 of db.routes) {
    if (sequenceOf(db, r1.id, fromStopId) === undefined) continue;
    for (const transferStop of getRouteStops(db, r1.id)) {
      if (transferStop.id === fromStopId || transferStop.id === toStopId) continue;
      const first = matchOnRoute(db, r1, fromStopId, transferStop.id);
      if (!first) continue;
      for (const r2 of db.routes) {
        if (r2.id === r1.id) continue;
        const second = matchOnRoute(db, r2, transferStop.id, toStopId);
        if (!second) continue;
        const candidate: TransferMatch = {
          first,
          second,
          transferStop,
          totalStops: first.segment.length + second.segment.length - 1,
        };
        const key = `${r1.id}>${r2.id}`;
        const existing = best.get(key);
        if (!existing || candidate.totalStops < existing.totalStops) best.set(key, candidate);
      }
    }
  }
  return [...best.values()].sort((a, b) => a.totalStops - b.totalStops).slice(0, limit);
}

export interface JourneyPlan {
  direct: DirectMatch[];
  /** Only populated when there is no direct match. */
  transfers: TransferMatch[];
}

export function planJourney(db: TransitDb, fromStopId: string, toStopId: string): JourneyPlan {
  const direct = findDirectRoutes(db, fromStopId, toStopId);
  const transfers = direct.length === 0 ? findTransferRoutes(db, fromStopId, toStopId) : [];
  return { direct, transfers };
}
