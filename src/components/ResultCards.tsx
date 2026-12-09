import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowRightLeft, Route as RouteIcon } from "lucide-react";

import { Countdown, FarePill } from "@/components/Badges";
import { actionButton, CopyWhatsAppButton, SaveButton } from "@/components/RouteActions";
import type { Stop } from "@/types";
import type { DirectMatch, TransferMatch } from "@/utils/routing";

function SegmentTrail({ segment }: { segment: Stop[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
      {segment.map((stop, index) => (
        <li key={stop.id} className="inline-flex items-center gap-1.5">
          <span
            className={
              index === 0 || index === segment.length - 1 ? "font-bold text-foreground" : "font-medium"
            }
          >
            {stop.name}
          </span>
          {index < segment.length - 1 && <ArrowRight className="size-3 shrink-0" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  );
}

function LegBody({ match }: { match: DirectMatch }) {
  const n = match.intermediateStops;
  return (
    <>
      <h3 className="text-base font-bold text-foreground">{match.route.label}</h3>
      <p className="mt-1 text-sm font-medium text-muted-foreground">
        {n === 0 ? "Next stop — no stops in between" : `${n} intermediate stop${n === 1 ? "" : "s"}`} •{" "}
        {match.segment.length} stops on this ride
      </p>
      <div className="mt-2">
        <SegmentTrail segment={match.segment} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <FarePill note={match.route.fare_note} />
        <Countdown routeId={match.route.id} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/details" search={{ route: match.route.id }} className={actionButton}>
          <RouteIcon className="size-4" aria-hidden="true" />
          View Full Route
        </Link>
        <SaveButton route={match.route} />
        <CopyWhatsAppButton route={match.route} segment={match.segment} />
      </div>
    </>
  );
}

export function DirectResultCard({ match }: { match: DirectMatch }) {
  return (
    <article className="surface card-lift border-l-4 border-l-success p-4 sm:p-5" data-testid="direct-result">
      <p className="mb-2 inline-flex rounded-full bg-success px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-success-foreground">
        Direct route
      </p>
      <LegBody match={match} />
    </article>
  );
}

export function TransferResultCard({ match }: { match: TransferMatch }) {
  return (
    <article className="surface card-lift border-l-4 border-l-primary p-4 sm:p-5" data-testid="transfer-result">
      <div className="flex flex-wrap items-center gap-2">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-primary-foreground">
          <ArrowRightLeft className="size-3.5" aria-hidden="true" />
          Smart 1-Transfer Option
        </p>
        <p className="text-sm font-semibold text-foreground">Change at {match.transferStop.name}</p>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {match.transferStop.landmark} • {match.totalStops} stops in total
      </p>
      <div className="mt-4 space-y-4">
        <div className="rounded-xl border border-border bg-background p-3 sm:p-4">
          <p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">Leg 1</p>
          <LegBody match={match.first} />
        </div>
        <div className="rounded-xl border border-border bg-background p-3 sm:p-4">
          <p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Leg 2 — after changing at {match.transferStop.name}
          </p>
          <LegBody match={match.second} />
        </div>
      </div>
    </article>
  );
}
