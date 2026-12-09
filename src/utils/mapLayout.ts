import type { Stop } from "@/types";

/**
 * Presentation-only layout for the schematic network map (not geographic,
 * not part of the relational model).
 *
 * Two drawings of the same network: "wide" for desktop/tablet and "tall" for
 * phones, so the map always fits its container without horizontal scrolling.
 * Each viewBox leaves room for the longest stop label on every side.
 */
export type MapVariant = "wide" | "tall";

export interface MapPoint {
  x: number;
  y: number;
  labelDx: number;
  labelDy: number;
  anchor: "start" | "middle" | "end";
}

export interface MapLayout {
  width: number;
  height: number;
  fontSize: number;
  points: Record<string, MapPoint>;
}

interface Template {
  width: number;
  height: number;
  fontSize: number;
  /** Admin-added stops are listed in rows below the curated drawing. */
  extraColumns: number[];
  seed: Record<string, MapPoint>;
}

const EXTRA_ROW_HEIGHT = 34;
/** Longest label drawn on the map; longer admin-added names are shortened with "…". */
export const MAP_LABEL_MAX_CHARS = 34;

const TEMPLATES: Record<MapVariant, Template> = {
  wide: {
    width: 900,
    height: 470,
    fontSize: 13,
    extraColumns: [44, 470],
    seed: {
      s01: { x: 70, y: 62, labelDx: 16, labelDy: -10, anchor: "start" },
      s02: { x: 150, y: 116, labelDx: 16, labelDy: -8, anchor: "start" },
      s03: { x: 232, y: 170, labelDx: -16, labelDy: 22, anchor: "end" },
      s04: { x: 322, y: 228, labelDx: -16, labelDy: 22, anchor: "end" },
      s07: { x: 432, y: 176, labelDx: 14, labelDy: 22, anchor: "start" },
      s05: { x: 540, y: 124, labelDx: 14, labelDy: 22, anchor: "start" },
      s06: { x: 650, y: 72, labelDx: 0, labelDy: -18, anchor: "middle" },
      s08: { x: 392, y: 296, labelDx: -16, labelDy: 22, anchor: "end" },
      s09: { x: 470, y: 372, labelDx: -16, labelDy: 20, anchor: "end" },
      s12: { x: 560, y: 266, labelDx: 16, labelDy: -10, anchor: "start" },
      s10: { x: 584, y: 348, labelDx: 16, labelDy: 5, anchor: "start" },
      s11: { x: 680, y: 404, labelDx: -4, labelDy: 28, anchor: "end" },
    },
  },
  tall: {
    width: 420,
    height: 600,
    fontSize: 12,
    extraColumns: [44],
    seed: {
      s01: { x: 60, y: 34, labelDx: 16, labelDy: 4, anchor: "start" },
      s02: { x: 60, y: 100, labelDx: 16, labelDy: 4, anchor: "start" },
      s03: { x: 60, y: 166, labelDx: 16, labelDy: 4, anchor: "start" },
      s04: { x: 60, y: 236, labelDx: 18, labelDy: 5, anchor: "start" },
      s07: { x: 170, y: 196, labelDx: 14, labelDy: 22, anchor: "start" },
      s05: { x: 250, y: 140, labelDx: 14, labelDy: 21, anchor: "start" },
      s06: { x: 330, y: 84, labelDx: 14, labelDy: -17, anchor: "end" },
      s08: { x: 130, y: 310, labelDx: 16, labelDy: -7, anchor: "start" },
      s12: { x: 228, y: 372, labelDx: 15, labelDy: 4, anchor: "start" },
      s09: { x: 130, y: 410, labelDx: 8, labelDy: 25, anchor: "end" },
      s10: { x: 210, y: 480, labelDx: 16, labelDy: 4, anchor: "start" },
      s11: { x: 210, y: 556, labelDx: 16, labelDy: 4, anchor: "start" },
    },
  },
};

export function mapLabel(name: string): string {
  return name.length > MAP_LABEL_MAX_CHARS ? `${name.slice(0, MAP_LABEL_MAX_CHARS - 1)}…` : name;
}

/** Seeded stops use curated positions; admin-added stops are listed in rows under the drawing. */
export function layoutStops(stops: Stop[], variant: MapVariant = "wide"): MapLayout {
  const template = TEMPLATES[variant];
  const points: Record<string, MapPoint> = {};
  let extra = 0;
  for (const stop of stops) {
    const seeded = template.seed[stop.id];
    if (seeded) {
      points[stop.id] = seeded;
    } else {
      const column = extra % template.extraColumns.length;
      const row = Math.floor(extra / template.extraColumns.length);
      points[stop.id] = {
        x: template.extraColumns[column] ?? 44,
        y: template.height + 14 + row * EXTRA_ROW_HEIGHT,
        labelDx: 16,
        labelDy: 4.5,
        anchor: "start",
      };
      extra += 1;
    }
  }
  const extraRows = Math.ceil(extra / template.extraColumns.length);
  return {
    width: template.width,
    height: template.height + (extraRows > 0 ? extraRows * EXTRA_ROW_HEIGHT + 12 : 0),
    fontSize: template.fontSize,
    points,
  };
}

export const ROUTE_COLOR_COUNT = 6;

export function routeColor(index: number): string {
  return `var(--route-${(index % ROUTE_COLOR_COUNT) + 1})`;
}
