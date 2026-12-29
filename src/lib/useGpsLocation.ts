import { useCallback, useEffect, useRef, useState } from "react";
import { getPosition, type Coords } from "@/lib/geo";

/** Request access once when a GPS page becomes active; retry only on user action. */
export function useGpsLocation(enabled: boolean) {
  const initialRequest = useRef<Promise<Coords> | null>(null);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<"denied" | "unavailable" | null>(null);
  const locate = useCallback(async () => {
    setLocating(true); setError(null);
    try { setCoords(await getPosition()); }
    catch (e) { setError(e instanceof Error && e.message === "denied" ? "denied" : "unavailable"); }
    finally { setLocating(false); }
  }, []);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setLocating(true); setError(null);
    initialRequest.current ??= getPosition();
    void initialRequest.current.then((position) => { if (active) setCoords(position); })
      .catch((e: unknown) => { if (active) setError(e instanceof Error && e.message === "denied" ? "denied" : "unavailable"); })
      .finally(() => { if (active) setLocating(false); });
    return () => { active = false; };
  }, [enabled]);
  return { coords, setCoords, locating, error, locate };
}
