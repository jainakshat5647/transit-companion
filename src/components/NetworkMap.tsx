import { MapPin, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { actionButton, primaryButton } from "@/components/RouteActions";
import { useTransit } from "@/components/TransitProvider";
import { cn } from "@/lib/utils";
import { getRoutesThroughStop, getRouteStops } from "@/utils/routing";
import { layoutStops, mapLabel, routeColor, type MapVariant } from "@/utils/mapLayout";

export interface ActiveLeg {
  routeId: string;
  stopIds: string[];
}

interface NetworkMapProps {
  fromId: string;
  toId: string;
  activeLegs: ActiveLeg[];
  onSetFrom: (stopId: string) => void;
  onSetTo: (stopId: string) => void;
}

export const shortRouteLabel = (label: string) => label.split("•")[0]?.trim() || label;

export function NetworkMap({ fromId, toId, activeLegs, onSetFrom, onSetTo }: NetworkMapProps) {
  const { db } = useTransit();
  const [selectedId, setSelectedId] = useState("");
  // Phones get the tall drawing so labels stay readable without sideways scrolling.
  const frameRef = useRef<HTMLDivElement>(null);
  const [variant, setVariant] = useState<MapVariant>("wide");
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const pick = () => setVariant(frame.clientWidth < 620 ? "tall" : "wide");
    pick();
    const observer = new ResizeObserver(pick);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);
  const map = useMemo(() => layoutStops(db.stops, variant), [db.stops, variant]);
  const layout = map.points;
  const selected = db.stops.find((s) => s.id === selectedId);
  const hasActive = activeLegs.length > 0;

  const points = (stopIds: string[], offset: number) =>
    stopIds
      .flatMap((id) => {
        const p = layout[id];
        return p ? [`${p.x},${p.y + offset}`] : [];
      })
      .join(" ");

  return (
    <section className="surface min-w-0 p-4 sm:p-5" aria-labelledby="network-map-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="network-map-title" className="text-base font-bold text-foreground">
            Interactive Curated Network Map • Static Routes
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Schematic diagram, not to scale and not live tracking. Tap any stop for details.
          </p>
        </div>
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5" aria-label="Route colours">
        {db.routes.map((route, index) => (
          <li key={route.id} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <span className="h-1.5 w-5 rounded-full" style={{ backgroundColor: routeColor(index) }} />
            {shortRouteLabel(route.label)}
          </li>
        ))}
      </ul>

      <div ref={frameRef} className="mt-3 overflow-hidden rounded-xl border border-border bg-background">
        <svg
          viewBox={`0 0 ${map.width} ${map.height}`}
          data-testid="network-map-svg"
          data-variant={variant}
          className={cn("mx-auto block h-auto w-full", variant === "tall" && "max-w-[460px]")}
          role="group"
          aria-label="Transit network map with all stops and routes"
        >
          {db.routes.map((route, index) => (
            <polyline
              key={route.id}
              points={points(
                getRouteStops(db, route.id).map((s) => s.id),
                (index - (db.routes.length - 1) / 2) * 3,
              )}
              fill="none"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ stroke: routeColor(index), opacity: hasActive ? 0.22 : 0.75 }}
            />
          ))}

          {activeLegs.map((leg) => {
            const index = Math.max(0, db.routes.findIndex((r) => r.id === leg.routeId));
            const pts = points(leg.stopIds, 0);
            return (
              <g key={`${leg.routeId}-${leg.stopIds.join("-")}`} data-testid="active-route-line">
                <polyline
                  points={pts}
                  fill="none"
                  strokeWidth={9}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ stroke: routeColor(index) }}
                />
                <polyline
                  points={pts}
                  fill="none"
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="route-flow"
                  style={{ stroke: "var(--card)" }}
                />
              </g>
            );
          })}

          {db.stops.map((stop) => {
            const p = layout[stop.id];
            if (!p) return null;
            const isFrom = stop.id === fromId;
            const isTo = stop.id === toId;
            const isSelected = stop.id === selectedId;
            const onLeg = activeLegs.some((leg) => leg.stopIds.includes(stop.id));
            const fill = isFrom ? "var(--success)" : isTo ? "var(--primary)" : "var(--card)";
            return (
              <g
                key={stop.id}
                role="button"
                tabIndex={0}
                aria-label={`${stop.name} — ${stop.landmark}`}
                aria-pressed={isSelected}
                onClick={() => setSelectedId(isSelected ? "" : stop.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelectedId(isSelected ? "" : stop.id);
                  }
                }}
                className="group outline-hidden"
                pointerEvents="bounding-box"
              >
                <circle cx={p.x} cy={p.y} r={20} fill="transparent" />
                {isSelected && (
                  <circle cx={p.x} cy={p.y} r={15} fill="none" strokeWidth={3} style={{ stroke: "var(--primary)" }} />
                )}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isFrom || isTo ? 10 : 8}
                  strokeWidth={3}
                  className="transition-transform group-hover:scale-110 group-focus-visible:scale-125"
                  style={{
                    fill,
                    stroke: "var(--foreground)",
                    transformOrigin: `${p.x}px ${p.y}px`,
                    opacity: hasActive && !onLeg && !isSelected ? 0.55 : 1,
                  }}
                />
                <text
                  x={p.x + p.labelDx}
                  y={p.y + p.labelDy}
                  textAnchor={p.anchor}
                  fontSize={map.fontSize}
                  fontWeight={isFrom || isTo || isSelected ? 800 : 600}
                  style={{
                    fill: "var(--foreground)",
                    stroke: "var(--background)",
                    strokeWidth: 4,
                    paintOrder: "stroke",
                    opacity: hasActive && !onLeg && !isSelected ? 0.6 : 1,
                  }}
                >
                  {mapLabel(stop.name)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border-2 border-foreground bg-success" /> From
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border-2 border-foreground bg-primary" /> To
        </span>
        {hasActive && <span className="font-semibold text-success-strong">Searched route highlighted</span>}
      </div>

      {selected && (
        <div className="mt-3 rounded-xl border border-primary/30 bg-primary-soft p-3" data-testid="stop-mini-card">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                <MapPin className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{selected.name}</span>
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">Landmark: {selected.landmark}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId("")}
              aria-label="Close stop details"
              className="rounded-lg p-1 text-muted-foreground hover:bg-card"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Passing routes</p>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {getRoutesThroughStop(db, selected.id).map((route) => (
              <li
                key={route.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground"
              >
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: routeColor(db.routes.findIndex((r) => r.id === route.id)) }}
                />
                {route.label}
              </li>
            ))}
            {getRoutesThroughStop(db, selected.id).length === 0 && (
              <li className="text-xs text-muted-foreground">No routes pass this stop yet.</li>
            )}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => onSetFrom(selected.id)} className={cn(primaryButton, "py-2")}>
              Set as From
            </button>
            <button type="button" onClick={() => onSetTo(selected.id)} className={actionButton}>
              Set as To
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
