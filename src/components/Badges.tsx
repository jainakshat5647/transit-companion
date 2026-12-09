import { Bot, Clock, IndianRupee, Timer } from "lucide-react";

import { useTransit } from "@/components/TransitProvider";
import { useNow } from "@/hooks/use-now";
import { cn } from "@/lib/utils";
import { formatCountdown, getNextDeparture, STATIC_BADGE_TEXT } from "@/utils/schedule";

export function StaticScheduleBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-pill-foreground/25 bg-pill px-3 py-1 text-xs font-bold text-pill-foreground",
        className,
      )}
    >
      <Clock className="size-3.5 shrink-0" aria-hidden="true" />
      {STATIC_BADGE_TEXT}
    </span>
  );
}

export function MockAiBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-pill-foreground/30 bg-pill px-3 py-1 text-xs font-bold uppercase tracking-wide text-pill-foreground",
        className,
      )}
    >
      <Bot className="size-3.5 shrink-0" aria-hidden="true" />
      Labelled Mock AI
    </span>
  );
}

export function FarePill({ note, className }: { note: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-start gap-1.5 rounded-xl border border-pill-foreground/25 bg-pill px-3 py-1.5 text-xs font-bold text-pill-foreground",
        className,
      )}
    >
      <IndianRupee className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      <span>{note}</span>
    </span>
  );
}

/** Live countdown to the next *static* departure — computed from the timetable, never GPS. */
export function Countdown({ routeId, className }: { routeId: string; className?: string }) {
  const { db } = useTransit();
  const now = useNow();
  const text = now ? formatCountdown(getNextDeparture(db, routeId, now)) : "Checking static schedule…";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-success/40 bg-success-soft px-3 py-1 text-xs font-bold text-success-strong",
        className,
      )}
    >
      <Timer className="size-3.5 shrink-0" aria-hidden="true" />
      {text}
    </span>
  );
}
