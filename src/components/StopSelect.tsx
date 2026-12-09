import { Check, ChevronsUpDown, MapPin, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import type { Stop } from "@/types";

interface StopSelectProps {
  label: string;
  placeholder: string;
  stops: Stop[];
  value: string;
  onChange: (stopId: string) => void;
  invalid?: boolean;
}

/** Searchable stop dropdown matching on stop name and landmark. */
export function StopSelect({ label, placeholder, stops, value, onChange, invalid = false }: StopSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const selected = stops.find((s) => s.id === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return stops;
    return stops.filter((s) => `${s.name} ${s.landmark}`.toLowerCase().includes(q));
  }, [stops, query]);

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    const onPointer = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  const choose = (stopId: string) => {
    onChange(stopId);
    setOpen(false);
    setQuery("");
  };

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={invalid}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl border bg-card px-3 py-2.5 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          invalid ? "border-destructive" : "border-input",
        )}
      >
        <MapPin className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0">
          {selected ? (
            <>
              <span className="block truncate text-sm font-semibold text-foreground">{selected.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{selected.landmark}</span>
            </>
          ) : (
            <span className="block truncate py-2 text-sm text-muted-foreground">{placeholder}</span>
          )}
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-border bg-popover shadow-soft">
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              ref={searchRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                const first = filtered[0];
                if (event.key === "Enter" && first) {
                  event.preventDefault();
                  choose(first.id);
                }
              }}
              aria-label={`Search ${label} stops`}
              placeholder="Search stop or landmark…"
              className="w-full bg-transparent py-2.5 text-sm text-foreground outline-hidden placeholder:text-muted-foreground"
            />
          </div>
          <ul id={listId} role="listbox" aria-label={`${label} stops`} className="max-h-64 overflow-y-auto p-1">
            {filtered.length === 0 && (
              <li className="px-3 py-4 text-center text-sm text-muted-foreground">No stops match “{query}”</li>
            )}
            {filtered.map((stop) => (
              <li key={stop.id} role="option" aria-selected={stop.id === value}>
                <button
                  type="button"
                  onClick={() => choose(stop.id)}
                  className={cn(
                    "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-hidden",
                    stop.id === value && "bg-accent",
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">{stop.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{stop.landmark}</span>
                  </span>
                  {stop.id === value && <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
