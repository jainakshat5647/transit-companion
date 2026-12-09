import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { createSeedDb } from "@/data/seed";
import { GUEST_SESSION, loadSession, saveSession } from "@/services/authService";
import { transitRepository } from "@/services/transitRepository";
import type { NewDepartureInput, NewRouteInput, NewStopInput, Route, Session, TransitDb } from "@/types";

type Theme = "light" | "dark";
const THEME_KEY = "pth.theme.v1";

interface TransitContextValue {
  db: TransitDb;
  /** False until browser storage has been read. */
  ready: boolean;
  session: Session;
  theme: Theme;
  savedRoutes: Route[];
  isSaved: (routeId: string) => boolean;
  toggleFavourite: (routeId: string) => boolean;
  addStop: (input: NewStopInput) => void;
  addRoute: (input: NewRouteInput) => void;
  addDepartures: (input: NewDepartureInput) => number;
  resetNetwork: () => void;
  signIn: (session: Session, remember: boolean) => void;
  signOut: () => void;
  toggleTheme: () => void;
}

const TransitContext = createContext<TransitContextValue | null>(null);

export function TransitProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<TransitDb>(createSeedDb);
  const [session, setSession] = useState<Session>(GUEST_SESSION);
  const [theme, setTheme] = useState<Theme>("light");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setDb(transitRepository.load());
    setSession(loadSession());
    try {
      if (window.localStorage.getItem(THEME_KEY) === "dark") setTheme("dark");
    } catch {
      // ignore blocked storage
    }
    setReady(true);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next: Theme = current === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(THEME_KEY, next);
      } catch {
        // ignore blocked storage
      }
      return next;
    });
  }, []);

  const value = useMemo<TransitContextValue>(() => {
    const mine = db.favourites.filter((f) => f.user_id === session.user_id);
    return {
      db,
      ready,
      session,
      theme,
      savedRoutes: db.routes.filter((r) => mine.some((f) => f.route_id === r.id)),
      isSaved: (routeId) => mine.some((f) => f.route_id === routeId),
      toggleFavourite: (routeId) => {
        const result = transitRepository.toggleFavourite(session.user_id, routeId);
        setDb(result.db);
        return result.saved;
      },
      addStop: (input) => setDb(transitRepository.addStop(input)),
      addRoute: (input) => setDb(transitRepository.addRoute(input)),
      addDepartures: (input) => {
        const result = transitRepository.addDepartures(input);
        setDb(result.db);
        return result.added;
      },
      resetNetwork: () => setDb(transitRepository.resetNetwork()),
      signIn: (next, remember) => {
        saveSession(next, remember);
        setSession(next);
      },
      signOut: () => {
        saveSession(GUEST_SESSION, false);
        setSession(GUEST_SESSION);
      },
      toggleTheme,
    };
  }, [db, ready, session, theme, toggleTheme]);

  return <TransitContext.Provider value={value}>{children}</TransitContext.Provider>;
}

export function useTransit(): TransitContextValue {
  const value = useContext(TransitContext);
  if (!value) throw new Error("useTransit must be used inside <TransitProvider>");
  return value;
}
