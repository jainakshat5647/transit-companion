import type { Route, Stop, TransitDb } from "@/types";
import { getRouteStops } from "@/utils/routing";
import { departuresFor, formatCountdown, getNextDeparture, weekdayOf } from "@/utils/schedule";

/** Plain-text summary that pastes cleanly into WhatsApp. */
export function buildWhatsAppText(
  db: TransitDb,
  route: Route,
  now: Date,
  segment?: Stop[],
): string {
  const stops = segment && segment.length > 0 ? segment : getRouteStops(db, route.id);
  const today = weekdayOf(now);
  const times = departuresFor(db, route.id, today);
  return [
    `*${route.label}*`,
    `Stops: ${stops.map((s) => s.name).join(" → ")}`,
    `Fare: ${route.fare_note}`,
    `${today} departures: ${times.length > 0 ? times.join(", ") : "none listed"}`,
    formatCountdown(getNextDeparture(db, route.id, now)),
    "_Static Schedule — Curated Reference Timings (not live tracking)_",
    "Shared via Public Transport Helper — GLA University & Mathura",
  ].join("\n");
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}
