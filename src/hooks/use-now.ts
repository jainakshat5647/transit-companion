import { useEffect, useState } from "react";

/** Local clock for countdowns. Null until mounted so server and client markup match. */
export function useNow(intervalMs = 20_000): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}
