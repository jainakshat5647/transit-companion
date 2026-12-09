import { createSeedDb, STOP_IDS } from "@/data/seed";
import type { Departure, Route, RouteStop, Stop, TransitDb, Weekday } from "@/types";
import { WEEKDAYS } from "@/types";

export type CityId = "mathura-vrindavan" | "jaipur" | "delhi-ncr" | "agra" | "worldwide";
export type TransportMode = "Bus" | "Auto" | "E-Rickshaw" | "Metro";

export interface StopGeo {
  lat: number;
  lng: number;
}

export interface CityPreset {
  label: string;
  fromId: string;
  toId: string;
}

export interface WorldExamplePreset {
  label: string;
  from: { name: string; landmark: string; lat: number; lng: number };
  to: { name: string; landmark: string; lat: number; lng: number };
}

export interface CityConfig {
  id: CityId;
  name: string;
  subtitle: string;
  center: StopGeo;
  zoom: number;
  db: TransitDb;
  stopCoords: Record<string, StopGeo>;
  routeModes: Record<string, TransportMode>;
  presets: CityPreset[];
  worldExamples?: WorldExamplePreset[];
}

const isWeekend = (day: Weekday) => day === "Sat" || day === "Sun";

function buildDepartures(
  timetable: Record<string, { weekday: string[]; weekend: string[] }>,
): Departure[] {
  return Object.entries(timetable).flatMap(([route_id, slots]) =>
    WEEKDAYS.flatMap((weekday) =>
      (isWeekend(weekday) ? slots.weekend : slots.weekday).map((time) => ({
        route_id,
        weekday,
        time,
      })),
    ),
  );
}

function buildRouteStops(order: Record<string, string[]>): RouteStop[] {
  return Object.entries(order).flatMap(([route_id, stopIds]) =>
    stopIds.map((stop_id, index) => ({ route_id, stop_id, sequence: index + 1 })),
  );
}

export function inferRouteMode(route: Route, routeModes?: Record<string, TransportMode>): TransportMode {
  const explicit = routeModes?.[route.id];
  if (explicit) return explicit;
  const hay = `${route.label} ${route.fare_note}`.toLowerCase();
  if (hay.includes("metro") || hay.includes("rail")) return "Metro";
  if (hay.includes("e-rickshaw") || hay.includes("erickshaw") || hay.includes("tempo")) return "E-Rickshaw";
  if (hay.includes("bus") || hay.includes("express")) return "Bus";
  return "Auto";
}

/** Coordinates for Mathura-Vrindavan curated stops (fallback near Mathura for admin-added stops). */
const mathuraCoords: Record<string, StopGeo> = {
  s01: { lat: 27.6057, lng: 77.5933 },
  s02: { lat: 27.6245, lng: 77.5802 },
  s03: { lat: 27.589, lng: 77.6048 },
  s04: { lat: 27.5625, lng: 77.6295 },
  s05: { lat: 27.5726, lng: 77.6725 },
  s06: { lat: 27.572, lng: 77.6795 },
  s07: { lat: 27.5668, lng: 77.6552 },
  s08: { lat: 27.515, lng: 77.6612 },
  s09: { lat: 27.4932, lng: 77.6584 },
  s10: { lat: 27.4986, lng: 77.6723 },
  s11: { lat: 27.4793, lng: 77.6761 },
  s12: { lat: 27.5048, lng: 77.6699 },
};

/* ---------------- JAIPUR ---------------- */
const jaipurStops: Stop[] = [
  { id: "jp_s01", name: "Sindhi Camp Bus Stand", landmark: "Station Road, Jaipur" },
  { id: "jp_s02", name: "Jaipur Junction", landmark: "Main Railway Entry" },
  { id: "jp_s03", name: "MI Road / Panch Batti", landmark: "City Centre" },
  { id: "jp_s04", name: "Badi Chaupar Metro", landmark: "Walled City Pink Gate" },
  { id: "jp_s05", name: "Hawa Mahal Gate", landmark: "Sireh Deori Bazar" },
  { id: "jp_s06", name: "Jal Mahal", landmark: "Amer Road" },
  { id: "jp_s07", name: "Amber Fort", landmark: "Suraj Pol Gate" },
  { id: "jp_s08", name: "Bapu Nagar / University", landmark: "JLN Marg" },
  { id: "jp_s09", name: "Malviya Nagar / WTP", landmark: "Gaurav Tower Marg" },
  { id: "jp_s10", name: "Mansarovar Metro", landmark: "New Sanganer Road" },
];

const jaipurRoutes: Route[] = [
  {
    id: "jp_r1",
    label: "Route J1 • Sindhi Camp → Amber Fort (Heritage AC Bus)",
    fare_note: "Shared bus ₹30 per seat • Reserved auto ₹280",
  },
  {
    id: "jp_r2",
    label: "Route J2 • Jaipur Junction → Hawa Mahal (Pink Line Metro + Walk)",
    fare_note: "Shared metro ₹20 per seat • Reserved auto ₹180",
  },
  {
    id: "jp_r3",
    label: "Route J3 • Jaipur Junction → Hawa Mahal (Walled City Shared Auto)",
    fare_note: "Shared auto ₹25 per seat • Reserved auto ₹160",
  },
  {
    id: "jp_r4",
    label: "Route J4 • Jaipur Junction → Malviya Nagar WTP (JLN Express Bus)",
    fare_note: "Shared bus ₹25 per seat • Reserved auto ₹260",
  },
  {
    id: "jp_r5",
    label: "Route J5 • Mansarovar → Badi Chaupar (Metro Corridor)",
    fare_note: "Shared metro ₹25 per seat • Reserved auto ₹240",
  },
  {
    id: "jp_r6",
    label: "Route J6 • Hawa Mahal → Amber Fort (E-Rickshaw Heritage Loop)",
    fare_note: "Shared e-rickshaw ₹20 per seat • Reserved auto ₹170",
  },
];

const jaipurOrder: Record<string, string[]> = {
  jp_r1: ["jp_s01", "jp_s03", "jp_s04", "jp_s05", "jp_s06", "jp_s07"],
  jp_r2: ["jp_s02", "jp_s01", "jp_s04", "jp_s05"],
  jp_r3: ["jp_s02", "jp_s03", "jp_s05"],
  jp_r4: ["jp_s02", "jp_s03", "jp_s08", "jp_s09"],
  jp_r5: ["jp_s10", "jp_s02", "jp_s01", "jp_s04"],
  jp_r6: ["jp_s05", "jp_s06", "jp_s07"],
};

const jaipurTimetable = {
  jp_r1: {
    weekday: ["06:30", "07:15", "08:00", "09:30", "11:00", "13:00", "15:00", "17:00", "18:30", "20:00"],
    weekend: ["07:00", "08:30", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00"],
  },
  jp_r2: {
    weekday: ["06:30", "07:00", "08:00", "09:00", "11:00", "13:30", "16:00", "18:00", "19:30", "20:30"],
    weekend: ["07:00", "08:30", "10:00", "12:00", "14:30", "17:00", "19:00", "20:30"],
  },
  jp_r3: {
    weekday: ["06:45", "07:45", "09:15", "11:15", "13:15", "15:15", "17:15", "19:15", "20:15"],
    weekend: ["07:15", "09:00", "11:00", "13:00", "15:00", "17:00", "19:00", "20:15"],
  },
  jp_r4: {
    weekday: ["06:30", "07:30", "08:45", "10:30", "12:30", "14:30", "16:30", "18:15", "20:00"],
    weekend: ["07:30", "09:30", "11:30", "13:30", "15:30", "17:30", "19:30", "20:30"],
  },
  jp_r5: {
    weekday: ["06:30", "07:30", "08:30", "10:00", "12:00", "14:00", "16:00", "18:00", "19:30", "20:30"],
    weekend: ["07:00", "08:30", "10:30", "12:30", "14:30", "16:30", "18:30", "20:30"],
  },
  jp_r6: {
    weekday: ["07:00", "08:30", "10:00", "11:30", "13:30", "15:30", "17:00", "18:30", "20:00"],
    weekend: ["07:00", "08:30", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00"],
  },
};

const jaipurCoords: Record<string, StopGeo> = {
  jp_s01: { lat: 26.9225, lng: 75.7995 },
  jp_s02: { lat: 26.9196, lng: 75.788 },
  jp_s03: { lat: 26.9154, lng: 75.8096 },
  jp_s04: { lat: 26.9219, lng: 75.824 },
  jp_s05: { lat: 26.9239, lng: 75.8267 },
  jp_s06: { lat: 26.9535, lng: 75.8462 },
  jp_s07: { lat: 26.9855, lng: 75.8513 },
  jp_s08: { lat: 26.8768, lng: 75.8054 },
  jp_s09: { lat: 26.8549, lng: 75.8058 },
  jp_s10: { lat: 26.8794, lng: 75.7501 },
};

/* ---------------- DELHI NCR ---------------- */
const delhiStops: Stop[] = [
  { id: "dl_s01", name: "New Delhi Railway Station", landmark: "Ajmeri Gate" },
  { id: "dl_s02", name: "Rajiv Chowk / Connaught Place", landmark: "Central Metro Interchange" },
  { id: "dl_s03", name: "Kashmere Gate ISBT", landmark: "Ring Road Terminal" },
  { id: "dl_s04", name: "Chandni Chowk", landmark: "Red Fort Approach" },
  { id: "dl_s05", name: "India Gate", landmark: "Kartavya Path Circle" },
  { id: "dl_s06", name: "AIIMS Metro", landmark: "Aurobindo Marg" },
  { id: "dl_s07", name: "Hauz Khas Metro", landmark: "Outer Ring Road" },
  { id: "dl_s08", name: "Noida Sector 18", landmark: "Atta Market Metro" },
  { id: "dl_s09", name: "Anand Vihar ISBT", landmark: "East Delhi Terminal" },
  { id: "dl_s10", name: "Cyber City Gurugram", landmark: "NH-48 Rapid Metro" },
];

const delhiRoutes: Route[] = [
  {
    id: "dl_r1",
    label: "Route D1 • Kashmere Gate → Hauz Khas (Yellow Line Metro)",
    fare_note: "Shared metro ₹40 per seat • Reserved auto ₹380",
  },
  {
    id: "dl_r2",
    label: "Route D2 • New Delhi Stn → India Gate (DTC City Bus 405)",
    fare_note: "Shared bus ₹15 per seat • Reserved auto ₹180",
  },
  {
    id: "dl_r3",
    label: "Route D3 • Rajiv Chowk → Noida Sec 18 (Blue Line Metro)",
    fare_note: "Shared metro ₹40 per seat • Reserved auto ₹350",
  },
  {
    id: "dl_r4",
    label: "Route D4 • Hauz Khas → Cyber City Gurugram (Express Shuttle)",
    fare_note: "Shared bus ₹50 per seat • Reserved auto ₹420",
  },
  {
    id: "dl_r5",
    label: "Route D5 • New Delhi Stn → Chandni Chowk (E-Rickshaw Feeder)",
    fare_note: "Shared e-rickshaw ₹20 per seat • Reserved auto ₹120",
  },
  {
    id: "dl_r6",
    label: "Route D6 • Rajiv Chowk → Anand Vihar ISBT (Shared Auto / Bus)",
    fare_note: "Shared auto ₹35 per seat • Reserved auto ₹320",
  },
];

const delhiOrder: Record<string, string[]> = {
  dl_r1: ["dl_s03", "dl_s04", "dl_s01", "dl_s02", "dl_s06", "dl_s07"],
  dl_r2: ["dl_s01", "dl_s02", "dl_s05", "dl_s06"],
  dl_r3: ["dl_s02", "dl_s05", "dl_s08"],
  dl_r4: ["dl_s07", "dl_s10"],
  dl_r5: ["dl_s01", "dl_s04", "dl_s03"],
  dl_r6: ["dl_s02", "dl_s08", "dl_s09"],
};

const delhiTimetable = {
  dl_r1: {
    weekday: ["06:30", "07:00", "08:00", "09:30", "11:30", "13:30", "15:30", "17:30", "19:00", "20:30"],
    weekend: ["07:00", "08:30", "10:00", "12:00", "14:00", "16:00", "18:30", "20:30"],
  },
  dl_r2: {
    weekday: ["06:30", "07:30", "08:30", "10:00", "12:00", "14:00", "16:00", "17:30", "19:00", "20:15"],
    weekend: ["07:15", "09:00", "11:00", "13:00", "15:00", "17:00", "19:00", "20:15"],
  },
  dl_r3: {
    weekday: ["06:30", "07:30", "08:30", "10:00", "12:00", "14:00", "16:00", "18:00", "19:30", "20:30"],
    weekend: ["07:00", "08:30", "10:30", "12:30", "14:30", "16:30", "18:30", "20:30"],
  },
  dl_r4: {
    weekday: ["06:45", "07:45", "09:00", "11:00", "13:00", "15:00", "17:00", "18:30", "20:00"],
    weekend: ["07:30", "09:30", "11:30", "13:30", "15:30", "17:30", "19:30", "20:00"],
  },
  dl_r5: {
    weekday: ["06:40", "08:00", "09:30", "11:30", "13:30", "15:30", "17:30", "19:00", "20:20"],
    weekend: ["07:00", "08:30", "10:30", "12:30", "14:30", "16:30", "18:30", "20:20"],
  },
  dl_r6: {
    weekday: ["06:30", "08:00", "09:30", "11:30", "13:30", "15:30", "17:30", "19:00", "20:30"],
    weekend: ["07:00", "09:00", "11:00", "13:00", "15:00", "17:00", "19:00", "20:30"],
  },
};

const delhiCoords: Record<string, StopGeo> = {
  dl_s01: { lat: 28.6429, lng: 77.2191 },
  dl_s02: { lat: 28.6328, lng: 77.2197 },
  dl_s03: { lat: 28.6675, lng: 77.2282 },
  dl_s04: { lat: 28.6579, lng: 77.2301 },
  dl_s05: { lat: 28.6129, lng: 77.2295 },
  dl_s06: { lat: 28.5689, lng: 77.2075 },
  dl_s07: { lat: 28.5433, lng: 77.2066 },
  dl_s08: { lat: 28.5708, lng: 77.3261 },
  dl_s09: { lat: 28.6469, lng: 77.316 },
  dl_s10: { lat: 28.495, lng: 77.0895 },
};

/* ---------------- AGRA ---------------- */
const agraStops: Stop[] = [
  { id: "ag_s01", name: "Agra Cantt Railway Station", landmark: "Station Road" },
  { id: "ag_s02", name: "Idgah Bus Stand", landmark: "Idgah Colony" },
  { id: "ag_s03", name: "Agra Fort", landmark: "Amar Singh Gate" },
  { id: "ag_s04", name: "Taj Mahal East Gate", landmark: "Shilpgram Road" },
  { id: "ag_s05", name: "Fatehabad Road", landmark: "Taj Nagari Metro" },
  { id: "ag_s06", name: "Sanjay Place", landmark: "MG Road Commercial Hub" },
  { id: "ag_s07", name: "Raja Ki Mandi", landmark: "MG Road Station" },
  { id: "ag_s08", name: "Bhagwan Talkies", landmark: "NH-19 Crossing" },
  { id: "ag_s09", name: "Sikandra", landmark: "Agra–Mathura NH-19" },
];

const agraRoutes: Route[] = [
  {
    id: "ag_r1",
    label: "Route A1 • Agra Cantt → Taj East Gate (City Bus Loop)",
    fare_note: "Shared bus ₹20 per seat • Reserved auto ₹180",
  },
  {
    id: "ag_r2",
    label: "Route A2 • Agra Cantt → Taj East Gate (Shared Auto Express)",
    fare_note: "Shared auto ₹30 per seat • Reserved auto ₹170",
  },
  {
    id: "ag_r3",
    label: "Route A3 • Taj East Gate → Sikandra (Agra Metro Priority)",
    fare_note: "Shared metro ₹30 per seat • Reserved auto ₹300",
  },
  {
    id: "ag_r4",
    label: "Route A4 • Agra Fort → Taj East Gate (E-Rickshaw Heritage)",
    fare_note: "Shared e-rickshaw ₹15 per seat • Reserved auto ₹100",
  },
  {
    id: "ag_r5",
    label: "Route A5 • Idgah Bus Stand → Sikandra (MG Road Bus)",
    fare_note: "Shared bus ₹25 per seat • Reserved auto ₹240",
  },
];

const agraOrder: Record<string, string[]> = {
  ag_r1: ["ag_s01", "ag_s02", "ag_s03", "ag_s05", "ag_s04"],
  ag_r2: ["ag_s01", "ag_s05", "ag_s04"],
  ag_r3: ["ag_s04", "ag_s05", "ag_s03", "ag_s06", "ag_s08", "ag_s09"],
  ag_r4: ["ag_s03", "ag_s04"],
  ag_r5: ["ag_s02", "ag_s07", "ag_s06", "ag_s08", "ag_s09"],
};

const agraTimetable = {
  ag_r1: {
    weekday: ["06:30", "07:30", "08:30", "10:00", "12:00", "14:00", "16:00", "18:00", "19:30", "20:30"],
    weekend: ["07:00", "08:30", "10:30", "12:30", "14:30", "16:30", "18:30", "20:30"],
  },
  ag_r2: {
    weekday: ["06:45", "07:45", "09:00", "11:00", "13:00", "15:00", "17:00", "18:30", "20:00"],
    weekend: ["07:15", "09:00", "11:00", "13:00", "15:00", "17:00", "19:00", "20:00"],
  },
  ag_r3: {
    weekday: ["06:30", "07:15", "08:15", "09:45", "11:45", "13:45", "15:45", "17:45", "19:15", "20:30"],
    weekend: ["07:00", "08:30", "10:00", "12:00", "14:00", "16:00", "18:00", "20:30"],
  },
  ag_r4: {
    weekday: ["06:30", "08:00", "09:30", "11:00", "13:00", "15:00", "17:00", "18:30", "20:00"],
    weekend: ["06:45", "08:15", "09:45", "11:45", "13:45", "15:45", "17:45", "19:45"],
  },
  ag_r5: {
    weekday: ["06:40", "08:10", "09:40", "11:40", "13:40", "15:40", "17:40", "19:10", "20:20"],
    weekend: ["07:10", "09:10", "11:10", "13:10", "15:10", "17:10", "19:10", "20:20"],
  },
};

const agraCoords: Record<string, StopGeo> = {
  ag_s01: { lat: 27.1583, lng: 77.9896 },
  ag_s02: { lat: 27.1674, lng: 78.0031 },
  ag_s03: { lat: 27.1795, lng: 78.0211 },
  ag_s04: { lat: 27.171, lng: 78.0494 },
  ag_s05: { lat: 27.1618, lng: 78.0442 },
  ag_s06: { lat: 27.1984, lng: 78.0063 },
  ag_s07: { lat: 27.1933, lng: 77.9912 },
  ag_s08: { lat: 27.2116, lng: 78.0046 },
  ag_s09: { lat: 27.2206, lng: 77.9506 },
};

export const CITIES: CityConfig[] = [
  {
    id: "mathura-vrindavan",
    name: "Mathura–Vrindavan",
    subtitle: "NH-19, Vrindavan Temples & Mathura Junction",
    center: { lat: 27.55, lng: 77.64 },
    zoom: 12,
    db: createSeedDb(),
    stopCoords: mathuraCoords,
    routeModes: {
      r1: "Bus",
      r2: "Bus",
      r3: "Auto",
      r4: "Auto",
      r5: "E-Rickshaw",
      r6: "E-Rickshaw",
    },
    presets: [
      { label: "GLA → Mathura Jn", fromId: STOP_IDS.gla, toId: STOP_IDS.mathuraJunction },
      { label: "GLA → Prem Mandir", fromId: STOP_IDS.gla, toId: STOP_IDS.premMandir },
      { label: "GLA → Janmabhoomi", fromId: STOP_IDS.gla, toId: STOP_IDS.janmabhoomi },
    ],
  },
  {
    id: "jaipur",
    name: "Jaipur",
    subtitle: "Pink City, Metro Corridor & Amber Heritage Belt",
    center: { lat: 26.915, lng: 75.808 },
    zoom: 12,
    db: {
      stops: jaipurStops,
      routes: jaipurRoutes,
      route_stops: buildRouteStops(jaipurOrder),
      departures: buildDepartures(jaipurTimetable),
      favourites: [],
    },
    stopCoords: jaipurCoords,
    routeModes: {
      jp_r1: "Bus",
      jp_r2: "Metro",
      jp_r3: "Auto",
      jp_r4: "Bus",
      jp_r5: "Metro",
      jp_r6: "E-Rickshaw",
    },
    presets: [
      { label: "Jaipur Jn → Hawa Mahal", fromId: "jp_s02", toId: "jp_s05" },
      { label: "Sindhi Camp → Amber Fort", fromId: "jp_s01", toId: "jp_s07" },
      { label: "Mansarovar → Hawa Mahal", fromId: "jp_s10", toId: "jp_s05" },
    ],
  },
  {
    id: "delhi-ncr",
    name: "Delhi NCR",
    subtitle: "Metro Interchanges, DTC Corridors & NCR Hubs",
    center: { lat: 28.6139, lng: 77.209 },
    zoom: 11,
    db: {
      stops: delhiStops,
      routes: delhiRoutes,
      route_stops: buildRouteStops(delhiOrder),
      departures: buildDepartures(delhiTimetable),
      favourites: [],
    },
    stopCoords: delhiCoords,
    routeModes: {
      dl_r1: "Metro",
      dl_r2: "Bus",
      dl_r3: "Metro",
      dl_r4: "Bus",
      dl_r5: "E-Rickshaw",
      dl_r6: "Auto",
    },
    presets: [
      { label: "New Delhi Stn → India Gate", fromId: "dl_s01", toId: "dl_s05" },
      { label: "Kashmere Gate → Hauz Khas", fromId: "dl_s03", toId: "dl_s07" },
      { label: "Rajiv Chowk → Noida Sec 18", fromId: "dl_s02", toId: "dl_s08" },
    ],
  },
  {
    id: "agra",
    name: "Agra",
    subtitle: "Taj Corridor, Agra Cantt & MG Road",
    center: { lat: 27.182, lng: 78.005 },
    zoom: 12,
    db: {
      stops: agraStops,
      routes: agraRoutes,
      route_stops: buildRouteStops(agraOrder),
      departures: buildDepartures(agraTimetable),
      favourites: [],
    },
    stopCoords: agraCoords,
    routeModes: {
      ag_r1: "Bus",
      ag_r2: "Auto",
      ag_r3: "Metro",
      ag_r4: "E-Rickshaw",
      ag_r5: "Bus",
    },
    presets: [
      { label: "Agra Cantt → Taj East Gate", fromId: "ag_s01", toId: "ag_s04" },
      { label: "Taj East Gate → Sikandra", fromId: "ag_s04", toId: "ag_s09" },
      { label: "Idgah → Sanjay Place", fromId: "ag_s02", toId: "ag_s06" },
    ],
  },
  {
    id: "worldwide",
    name: "Worldwide / Any Location",
    subtitle: "Search any address or landmark on Earth via OpenStreetMap",
    center: { lat: 28.6139, lng: 77.209 },
    zoom: 4,
    db: { stops: [], routes: [], route_stops: [], departures: [], favourites: [] },
    stopCoords: {},
    routeModes: {},
    presets: [],
    worldExamples: [
      {
        label: "London: King's Cross → Tower Bridge",
        from: { name: "King's Cross Station", landmark: "London, UK", lat: 51.5308, lng: -0.1238 },
        to: { name: "Tower Bridge", landmark: "London, UK", lat: 51.5055, lng: -0.0754 },
      },
      {
        label: "Paris: Gare du Nord → Eiffel Tower",
        from: { name: "Gare du Nord", landmark: "Paris, France", lat: 48.8809, lng: 2.3553 },
        to: { name: "Eiffel Tower", landmark: "Paris, France", lat: 48.8584, lng: 2.2945 },
      },
      {
        label: "Tokyo: Tokyo Station → Shibuya",
        from: { name: "Tokyo Station", landmark: "Chiyoda, Tokyo", lat: 35.6812, lng: 139.7671 },
        to: { name: "Shibuya Crossing", landmark: "Shibuya, Tokyo", lat: 35.6595, lng: 139.7004 },
      },
    ],
  },
];

export function getCityConfig(cityId: CityId): CityConfig {
  return CITIES.find((c) => c.id === cityId) ?? CITIES[0]!;
}

/** Deterministic fallback coordinates near city center for admin-added stops without static lat/lng. */
export function resolveStopCoords(stopId: string, city: CityConfig): StopGeo {
  const known = city.stopCoords[stopId];
  if (known) return known;
  let hash = 0;
  for (let i = 0; i < stopId.length; i += 1) {
    hash = (hash * 31 + stopId.charCodeAt(i)) | 0;
  }
  const latOffset = (((hash & 0xff) / 255) - 0.5) * 0.035;
  const lngOffset = ((((hash >> 8) & 0xff) / 255) - 0.5) * 0.035;
  return {
    lat: Number((city.center.lat + latOffset).toFixed(5)),
    lng: Number((city.center.lng + lngOffset).toFixed(5)),
  };
}
