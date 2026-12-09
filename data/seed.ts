import type { Departure, Route, RouteStop, Stop, TransitDb, Weekday } from "@/types";
import { WEEKDAYS } from "@/types";

/** Curated reference dataset. Static timings — never live GPS data. */

export const STOP_IDS = {
  gla: "s01",
  chaumuha: "s02",
  akbarpur: "s03",
  chhatikara: "s04",
  premMandir: "s05",
  iskcon: "s06",
  akshayPatra: "s07",
  highwayPlaza: "s08",
  goverdhanChauraha: "s09",
  bhuteshwar: "s10",
  mathuraJunction: "s11",
  janmabhoomi: "s12",
} as const;

export const seedStops: Stop[] = [
  { id: "s01", name: "GLA University Main Gate", landmark: "NH-19, Chaumuha" },
  { id: "s02", name: "Chaumuha Bus Stand", landmark: "NH-19" },
  { id: "s03", name: "Akbarpur Crossing", landmark: "Agra–Delhi Highway" },
  { id: "s04", name: "Chhatikara Crossing", landmark: "Vrindavan Turn" },
  { id: "s05", name: "Prem Mandir Gate", landmark: "Raman Reti" },
  { id: "s06", name: "ISKCON Temple Gate", landmark: "Bhaktivedanta Swami Marg" },
  { id: "s07", name: "Akshay Patra Temple", landmark: "Chhatikara Road" },
  { id: "s08", name: "Highway Plaza / Mandi Chauraha", landmark: "NH-19" },
  { id: "s09", name: "Goverdhan Chauraha", landmark: "Main Bus Stop" },
  { id: "s10", name: "Bhuteshwar Railway Station", landmark: "Station Road" },
  { id: "s11", name: "Mathura Junction", landmark: "Platform 1 Gate" },
  { id: "s12", name: "Krishna Janmabhoomi Gate", landmark: "Deeg Gate" },
];

export const seedRoutes: Route[] = [
  {
    id: "r1",
    label: "Route 1 • GLA Campus → Mathura Junction (Station Express)",
    fare_note: "Shared auto/bus ₹40 per seat • Reserved auto ₹350",
  },
  {
    id: "r2",
    label: "Route 2 • Mathura Junction → GLA Campus (Campus Return)",
    fare_note: "Shared auto/bus ₹40 per seat • Reserved auto ₹350",
  },
  {
    id: "r3",
    label: "Route 3 • GLA Campus → Vrindavan (Temple Darshan)",
    fare_note: "Shared auto ₹30 per seat • Reserved auto ₹250",
  },
  {
    id: "r4",
    label: "Route 4 • Vrindavan → GLA Campus (Evening Return)",
    fare_note: "Shared auto ₹30 per seat • Reserved auto ₹250",
  },
  {
    id: "r5",
    label: "Route 5 • Vrindavan → Mathura City Connector",
    fare_note: "Shared tempo/e-rickshaw ₹25 per seat • Reserved auto ₹200",
  },
  {
    id: "r6",
    label: "Route 6 • Mathura City → Vrindavan Connector",
    fare_note: "Shared tempo/e-rickshaw ₹25 per seat • Reserved auto ₹220",
  },
];

const routeStopOrder: Record<string, string[]> = {
  r1: ["s01", "s02", "s03", "s04", "s08", "s09", "s10", "s11"],
  r2: ["s11", "s10", "s09", "s08", "s04", "s03", "s02", "s01"],
  r3: ["s01", "s02", "s03", "s04", "s07", "s05", "s06"],
  r4: ["s06", "s05", "s07", "s04", "s03", "s02", "s01"],
  r5: ["s06", "s05", "s04", "s08", "s12", "s10", "s11"],
  r6: ["s11", "s10", "s12", "s09", "s08", "s04", "s07", "s05"],
};

export const seedRouteStops: RouteStop[] = Object.entries(routeStopOrder).flatMap(
  ([route_id, stopIds]) =>
    stopIds.map((stop_id, index) => ({ route_id, stop_id, sequence: index + 1 })),
);

const timetable: Record<string, { weekday: string[]; weekend: string[] }> = {
  r1: {
    weekday: ["06:30", "07:30", "08:30", "10:00", "12:00", "14:00", "16:00", "17:15", "18:30", "20:00"],
    weekend: ["07:00", "08:30", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00"],
  },
  r2: {
    weekday: ["06:45", "07:45", "09:00", "11:00", "13:00", "15:00", "16:30", "18:00", "19:15", "20:30"],
    weekend: ["07:15", "09:00", "11:00", "13:00", "15:00", "17:00", "19:00", "20:30"],
  },
  r3: {
    weekday: ["06:30", "08:00", "09:30", "11:00", "13:00", "15:00", "16:30", "17:45", "19:00"],
    weekend: ["06:30", "07:30", "09:00", "10:30", "12:00", "14:00", "16:00", "17:30", "19:00"],
  },
  r4: {
    weekday: ["07:30", "09:00", "10:30", "12:30", "14:30", "16:00", "17:30", "19:00", "20:30"],
    weekend: ["07:30", "09:00", "11:00", "13:00", "15:00", "17:00", "18:30", "20:00", "20:30"],
  },
  r5: {
    weekday: ["06:40", "08:10", "09:40", "11:10", "13:10", "15:10", "17:10", "18:40", "20:10"],
    weekend: ["06:40", "08:10", "09:40", "11:40", "13:40", "15:40", "17:40", "19:40"],
  },
  r6: {
    weekday: ["06:50", "08:20", "09:50", "11:20", "13:20", "15:20", "17:20", "18:50", "20:20"],
    weekend: ["06:50", "08:20", "10:20", "12:20", "14:20", "16:20", "18:20", "20:20"],
  },
};

const isWeekend = (day: Weekday) => day === "Sat" || day === "Sun";

export const seedDepartures: Departure[] = Object.entries(timetable).flatMap(([route_id, slots]) =>
  WEEKDAYS.flatMap((weekday) =>
    (isWeekend(weekday) ? slots.weekend : slots.weekday).map((time) => ({
      route_id,
      weekday,
      time,
    })),
  ),
);

export function createSeedDb(): TransitDb {
  return {
    stops: seedStops.map((s) => ({ ...s })),
    routes: seedRoutes.map((r) => ({ ...r })),
    route_stops: seedRouteStops.map((rs) => ({ ...rs })),
    departures: seedDepartures.map((d) => ({ ...d })),
    favourites: [],
  };
}
