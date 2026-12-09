import type { Stop } from "@/types";

/**
 * Presentation-only layout for the schematic network map (not geographic,
 * not part of the relational model).
 */
export const MAP_WIDTH = 800;
export const MAP_HEIGHT = 450;

export interface MapPoint {
  x: number;
  y: number;
  labelDx: number;
  labelDy: number;
  anchor: "start" | "middle" | "end";
}

const seedLayout: Record<string, MapPoint> = {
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
  s11: { x: 680, y: 404, labelDx: -4, labelDy: 26, anchor: "end" },
};

/** Seeded stops use curated positions; admin-added stops line up in a free strip. */
export function layoutStops(stops: Stop[]): Record<string, MapPoint> {
  const layout: Record<string, MapPoint> = {};
  let extra = 0;
  for (const stop of stops) {
    const seeded = seedLayout[stop.id];
    if (seeded) {
      layout[stop.id] = seeded;
    } else {
      const column = extra % 3;
      const row = Math.floor(extra / 3);
      layout[stop.id] = {
        x: 60 + column * 105,
        y: 300 + row * 52,
        labelDx: 0,
        labelDy: 24,
        anchor: "middle",
      };
      extra += 1;
    }
  }
  return layout;
}

export const ROUTE_COLOR_COUNT = 6;

export function routeColor(index: number): string {
  return `var(--route-${(index % ROUTE_COLOR_COUNT) + 1})`;
}
