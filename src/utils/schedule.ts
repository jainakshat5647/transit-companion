import type { TransitDb, Weekday } from "@/types";
import { WEEKDAYS } from "@/types";

export const STATIC_BADGE_TEXT = "Static Schedule — Curated Reference Timings";

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidTime(value: string): boolean {
  return TIME_PATTERN.test(value);
}

export function minutesOfDay(time: string): number {
  const [h, m] = time.split(":");
  return Number(h ?? 0) * 60 + Number(m ?? 0);
}

/** Local weekday of a Date (JS getDay: 0 = Sunday). */
export function weekdayOf(date: Date): Weekday {
  return WEEKDAYS[(date.getDay() + 6) % 7] ?? "Mon";
}

export function departuresFor(db: TransitDb, routeId: string, weekday: Weekday): string[] {
  return db.departures
    .filter((d) => d.route_id === routeId && d.weekday === weekday)
    .map((d) => d.time)
    .sort((a, b) => minutesOfDay(a) - minutesOfDay(b));
}

export interface NextDeparture {
  time: string;
  weekday: Weekday;
  /** 0 = today, 1 = tomorrow, … */
  dayOffset: number;
  minutesAway: number;
}

/**
 * Next-Departure Countdown Engine: compares local time with today's static
 * departures and rolls over to the following days after hours.
 */
export function getNextDeparture(db: TransitDb, routeId: string, now: Date): NextDeparture | null {
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const todayIndex = (now.getDay() + 6) % 7;
  for (let dayOffset = 0; dayOffset <= 7; dayOffset++) {
    const weekday = WEEKDAYS[(todayIndex + dayOffset) % 7] ?? "Mon";
    const slots = departuresFor(db, routeId, weekday);
    const time = dayOffset === 0 ? slots.find((t) => minutesOfDay(t) >= nowMinutes) : slots[0];
    if (time) {
      return {
        time,
        weekday,
        dayOffset,
        minutesAway: dayOffset * 1440 + minutesOfDay(time) - nowMinutes,
      };
    }
  }
  return null;
}

export function formatCountdown(next: NextDeparture | null): string {
  if (!next) return "No static departures listed";
  if (next.dayOffset === 0) {
    if (next.minutesAway === 0) return "Departing now • Static Schedule";
    return `Next in ${next.minutesAway} ${next.minutesAway === 1 ? "min" : "mins"} • Static Schedule`;
  }
  if (next.dayOffset === 1) return `Next departure tomorrow at ${next.time}`;
  return `Next departure ${next.weekday} at ${next.time}`;
}
