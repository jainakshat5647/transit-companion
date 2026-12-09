import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { createSeedDb } from "@/data/seed";
import { favouriteKey, GUEST_SESSION, loadDeviceId, loadSession, saveSession } from "@/services/authService";
import { toggleFavouriteRow } from "@/services/transitConstraints";
import { transitRepository, type TransitNetwork } from "@/services/transitRepository";
import type { NewDepartureInput, NewRouteInput, NewStopInput, Route, Session, TransitDb } from "@/types";

type Theme = "light" | "dark";
/** loading: first read in flight • live: rows come from the online database • offline: built-in copy shown. */
export type DbStatus = "loading" | "live" | "offline";
const THEME_KEY = "pth.theme.v1";

interface TransitContextValue {
  db: TransitDb;
  dbStatus: DbStatus;
  /** False until browser storage has been read. */
  ready: boolean;
  /** True once the visitor signed in or chose to continue as a guest. */
  entered: boolean;
  session: Session;
  theme: Theme;
  savedRoutes: Route[];
  isSaved: (routeId: string) => boolean;
  /** Resolves to true when the route is now saved, false when it was removed. */
  toggleFavourite: (routeId: string) => Promise<boolean>;
  addStop: (input: NewStopInput) => Promise<void>;
  addRoute: (input: NewRouteInput) => Promise<void>;
  addDepartures: (input: NewDepartureInput) => Promise<number>;
  /** Re-reads the network tables from the online database. */
  refresh: () => Promise<void>;
  signIn: (session: Session, remember: boolean) => void;
  signOut: () => void;
  toggleTheme: () => void;
}

const TransitContext = createContext<TransitContextValue | null>(null);

export function TransitProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<TransitDb>(createSeedDb);
  const [dbStatus, setDbStatus] = useState<DbStatus>("loading");
  const [session, setSession] = useState<Session | null>(null);
  const [deviceId, setDeviceId] = useState("");
  const [theme, setTheme] = useState<Theme>("light");
  const [ready, setReady] = useState(false);

  const applyNetwork = useCallback((network: TransitNetwork) => {
    setDb((current) => ({
      ...network,
      favourites: current.favourites.filter((f) => network.routes.some((r) => r.id === f.route_id)),
    }));
    setDbStatus("live");
  }, []);

  const refresh = useCallback(async () => {
    try {
      applyNetwork(await transitRepository.loadNetwork());
    } catch {
      setDbStatus((current) => (current === "live" ? "live" : "offline"));
    }
  }, [applyNetwork]);

  useEffect(() => {
    setSession(loadSession());
    setDeviceId(loadDeviceId());
    try {
      if (window.localStorage.getItem(THEME_KEY) === "dark") setTheme("dark");
    } catch {
      // ignore blocked storage
    }
    setReady(true);
    void refresh();
  }, [refresh]);

  const userKey = session && deviceId ? favouriteKey(session, deviceId) : "";

  useEffect(() => {
    let cancelled = false;
    setDb((current) => ({ ...current, favourites: [] }));
    if (!userKey) return;
    transitRepository
      .loadFavourites(userKey)
      .then((favourites) => {
        if (!cancelled) setDb((current) => ({ ...current, favourites }));
      })
      .catch(() => {
        // saved routes stay empty until the database is reachable again
      });
    return () => {
      cancelled = true;
    };
  }, [userKey]);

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
    const mine = db.favourites.filter((f) => f.user_id === userKey);
    return {
      db,
      dbStatus,
      ready,
      entered: session !== null,
      session: session ?? GUEST_SESSION,
      theme,
      savedRoutes: db.routes.filter((r) => mine.some((f) => f.route_id === r.id)),
      isSaved: (routeId) => mine.some((f) => f.route_id === routeId),
      toggleFavourite: async (routeId) => {
        if (!userKey) throw new Error("Sign in or continue as a guest to save routes");
        const before = db.favourites;
        const result = toggleFavouriteRow(db, userKey, routeId);
        setDb((current) => ({ ...current, favourites: result.db.favourites }));
        try {
          if (result.saved) await transitRepository.saveFavourite(userKey, routeId);
          else await transitRepository.removeFavourite(userKey, routeId);
        } catch (error) {
          setDb((current) => ({ ...current, favourites: before }));
          throw error;
        }
        return result.saved;
      },
      addStop: async (input) => applyNetwork(await transitRepository.addStop(input)),
      addRoute: async (input) => applyNetwork(await transitRepository.addRoute(input)),
      addDepartures: async (input) => {
        const result = await transitRepository.addDepartures(input);
        applyNetwork(result.network);
        return result.added;
      },
      refresh,
      signIn: (next, remember) => {
        saveSession(next, remember);
        setSession(next);
      },
      signOut: () => {
        saveSession(null, false);
        setSession(null);
      },
      toggleTheme,
    };
  }, [db, dbStatus, ready, session, theme, userKey, applyNetwork, refresh, toggleTheme]);

  return <TransitContext.Provider value={value}>{children}</TransitContext.Provider>;
}

export function useTransit(): TransitContextValue {
  const value = useContext(TransitContext);
  if (!value) throw new Error("useTransit must be used inside <TransitProvider>");
  return value;
}
