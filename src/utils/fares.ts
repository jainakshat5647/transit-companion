import { STOP_IDS } from "@/data/seed";
import type { TransitDb } from "@/types";
import { sequenceOf } from "@/utils/routing";

export interface ParsedFare {
  /** Per-seat shared auto/bus fare in ₹ (first ₹ amount in the note). */
  shared: number | null;
  /** Whole-vehicle reserved auto fare in ₹ (second ₹ amount in the note). */
  reserved: number | null;
}

export function parseFare(fareNote: string): ParsedFare {
  const amounts = [...fareNote.matchAll(/₹\s*(\d+)/g)].map((m) => Number(m[1]));
  return { shared: amounts[0] ?? null, reserved: amounts[1] ?? null };
}

export function buildFareNote(shared: number, reserved: number): string {
  return `Shared auto/bus ₹${shared} per seat • Reserved auto ₹${reserved}`;
}

export const BUDGET_LIMIT = 30;

export function isBudgetRoute(fareNote: string): boolean {
  const { shared } = parseFare(fareNote);
  return shared !== null && shared <= BUDGET_LIMIT;
}

const VRINDAVAN_STOPS: string[] = [STOP_IDS.premMandir, STOP_IDS.iskcon, STOP_IDS.akshayPatra];

const has = (db: TransitDb, routeId: string, stopId: string) =>
  sequenceOf(db, routeId, stopId) !== undefined;

export function isCampusStationRoute(db: TransitDb, routeId: string): boolean {
  return has(db, routeId, STOP_IDS.gla) && has(db, routeId, STOP_IDS.mathuraJunction);
}

export function isCampusVrindavanRoute(db: TransitDb, routeId: string): boolean {
  return has(db, routeId, STOP_IDS.gla) && VRINDAVAN_STOPS.some((id) => has(db, routeId, id));
}

export interface FareSplit {
  riders: number;
  sharedTotal: number | null;
  sharedPerPerson: number | null;
  reservedTotal: number | null;
  reservedPerPerson: number | null;
  cheaper: "shared" | "reserved" | "equal" | null;
}

/** Student Group Fare Split for 1–4 riders (reserved fare rounded up per person). */
export function splitFare(fareNote: string, riders: number): FareSplit {
  const n = Math.min(4, Math.max(1, Math.round(riders)));
  const { shared, reserved } = parseFare(fareNote);
  const reservedPerPerson = reserved === null ? null : Math.ceil(reserved / n);
  let cheaper: FareSplit["cheaper"] = null;
  if (shared !== null && reservedPerPerson !== null) {
    cheaper = shared < reservedPerPerson ? "shared" : shared > reservedPerPerson ? "reserved" : "equal";
  }
  return {
    riders: n,
    sharedTotal: shared === null ? null : shared * n,
    sharedPerPerson: shared,
    reservedTotal: reserved,
    reservedPerPerson,
    cheaper,
  };
}
