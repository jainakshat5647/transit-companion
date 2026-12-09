import { describe, expect, it } from "vitest";

import { createSeedDb, STOP_IDS } from "@/data/seed";
import { ConstraintError, insertDepartures, insertRoute, toggleFavouriteRow } from "@/services/transitConstraints";
import { WEEKDAYS } from "@/types";
import { answerQuery } from "@/utils/assistant";
import { isBudgetRoute, splitFare } from "@/utils/fares";
import { ERR_EMPTY, ERR_SAME, findDirectRoutes, planJourney, sequenceOf, validateJourney } from "@/utils/routing";
import { departuresFor, formatCountdown, getNextDeparture, minutesOfDay } from "@/utils/schedule";

const db = createSeedDb();
// 7 Dec 2026 is a Monday.
const monday = (h: number, m: number) => new Date(2026, 11, 7, h, m);

describe("seed dataset", () => {
  it("has 12 stops and 6 routes with strictly ordered, unique sequences", () => {
    expect(db.stops).toHaveLength(12);
    expect(db.routes).toHaveLength(6);
    for (const route of db.routes) {
      const rows = db.route_stops.filter((rs) => rs.route_id === route.id);
      expect(rows.map((r) => r.sequence)).toEqual(rows.map((_, i) => i + 1));
      expect(new Set(rows.map((r) => r.stop_id)).size).toBe(rows.length);
    }
  });

  it("lists at least 8 departures per route per day between 06:30 and 20:30", () => {
    for (const route of db.routes) {
      for (const day of WEEKDAYS) {
        const times = departuresFor(db, route.id, day);
        expect(times.length).toBeGreaterThanOrEqual(8);
        for (const t of times) {
          expect(minutesOfDay(t)).toBeGreaterThanOrEqual(minutesOfDay("06:30"));
          expect(minutesOfDay(t)).toBeLessThanOrEqual(minutesOfDay("20:30"));
        }
      }
    }
  });
});

describe("input validation", () => {
  it("blocks empty selections", () => {
    expect(validateJourney("", STOP_IDS.gla)).toBe(ERR_EMPTY);
  });
  it("rejects identical origin and destination", () => {
    expect(validateJourney(STOP_IDS.gla, STOP_IDS.gla)).toBe(
      "Origin and destination stops cannot be the same",
    );
    expect(ERR_SAME).toBe("Origin and destination stops cannot be the same");
  });
});

describe("direct route matching", () => {
  it("only matches routes where the origin comes before the destination", () => {
    const forward = findDirectRoutes(db, STOP_IDS.gla, STOP_IDS.mathuraJunction);
    expect(forward.map((m) => m.route.id)).toEqual(["r1"]);
    expect(forward[0]?.intermediateStops).toBe(6);
    expect(forward[0]?.segment[0]?.id).toBe(STOP_IDS.gla);
    expect(forward[0]?.segment.at(-1)?.id).toBe(STOP_IDS.mathuraJunction);

    const reverse = findDirectRoutes(db, STOP_IDS.mathuraJunction, STOP_IDS.gla);
    expect(reverse.map((m) => m.route.id)).toEqual(["r2"]);
  });

  it("finds the three preset journeys directly", () => {
    expect(findDirectRoutes(db, STOP_IDS.gla, STOP_IDS.premMandir).length).toBeGreaterThan(0);
    expect(findDirectRoutes(db, STOP_IDS.gla, STOP_IDS.goverdhanChauraha).length).toBeGreaterThan(0);
  });
});

describe("1-transfer fallback", () => {
  it("offers an interchange when no direct route exists", () => {
    const plan = planJourney(db, STOP_IDS.gla, STOP_IDS.janmabhoomi);
    expect(plan.direct).toHaveLength(0);
    expect(plan.transfers.length).toBeGreaterThan(0);
    for (const t of plan.transfers) {
      const r1 = t.first.route.id;
      const r2 = t.second.route.id;
      expect(sequenceOf(db, r1, STOP_IDS.gla)!).toBeLessThan(sequenceOf(db, r1, t.transferStop.id)!);
      expect(sequenceOf(db, r2, t.transferStop.id)!).toBeLessThan(sequenceOf(db, r2, STOP_IDS.janmabhoomi)!);
    }
  });

  it("does not run when a direct route exists", () => {
    expect(planJourney(db, STOP_IDS.gla, STOP_IDS.mathuraJunction).transfers).toHaveLength(0);
  });
});

describe("next-departure countdown", () => {
  it("counts down to the upcoming slot today", () => {
    const next = getNextDeparture(db, "r1", monday(6, 0));
    expect(next?.time).toBe("06:30");
    expect(formatCountdown(next)).toBe("Next in 30 mins • Static Schedule");
  });
  it("rolls over to tomorrow after hours", () => {
    const next = getNextDeparture(db, "r1", monday(21, 0));
    expect(next?.dayOffset).toBe(1);
    expect(formatCountdown(next)).toBe("Next departure tomorrow at 06:30");
  });
});

describe("fares", () => {
  it("splits a reserved auto between 1–4 riders", () => {
    const split = splitFare("Shared auto ₹40 per seat • Reserved auto ₹350", 4);
    expect(split.reservedPerPerson).toBe(88);
    expect(split.sharedTotal).toBe(160);
    expect(split.cheaper).toBe("shared");
    expect(splitFare("Shared ₹40 • Reserved ₹350", 9).riders).toBe(4);
  });
  it("flags routes at or under ₹30 as budget", () => {
    expect(isBudgetRoute("Shared auto ₹30 per seat • Reserved auto ₹250")).toBe(true);
    expect(isBudgetRoute("Shared auto ₹40 per seat • Reserved auto ₹350")).toBe(false);
  });
});

describe("table constraints", () => {
  it("keeps favourites unique per (user_id, route_id)", () => {
    const once = toggleFavouriteRow(db, "u1", "r1");
    expect(once.saved).toBe(true);
    expect(once.db.favourites).toEqual([{ user_id: "u1", route_id: "r1" }]);
    const twice = toggleFavouriteRow(once.db, "u1", "r1");
    expect(twice.saved).toBe(false);
    expect(twice.db.favourites).toHaveLength(0);
  });
  it("rejects a route that repeats a stop, and duplicate departures", () => {
    expect(() =>
      insertRoute(db, { label: "X", fare_note: "₹10", stop_ids: ["s01", "s02", "s01"] }),
    ).toThrow(ConstraintError);
    expect(() => insertDepartures(db, { route_id: "r1", weekdays: ["Mon"], time: "06:30" })).toThrow(
      ConstraintError,
    );
    expect(insertDepartures(db, { route_id: "r1", weekdays: ["Mon"], time: "09:15" }).added).toBe(1);
  });
});

describe("mock AI helper", () => {
  const ctx = { now: monday(6, 0), fromStopId: "", toStopId: "" };
  it("answers deterministically from the dataset", () => {
    const a = answerQuery(db, "Cheapest route?", "en", ctx);
    expect(a).toBe(answerQuery(db, "Cheapest route?", "en", ctx));
    expect(a).toContain("₹25");
    expect(answerQuery(db, "Reach Prem Mandir?", "en", ctx)).toContain("Route 3");
    expect(answerQuery(db, "Earliest departure?", "en", ctx)).toContain("06:30");
    expect(answerQuery(db, "Reach Prem Mandir?", "hi", ctx)).toContain("सीधा रूट");
  });
});
