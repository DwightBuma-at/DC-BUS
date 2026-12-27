import { useCallback, useEffect, useState } from "react";
import { DAVAO_MAX_BOUNDS } from "@/constants/davao";

export interface UserPosition {
  lat: number;
  lng: number;
  /** Metres. */
  accuracy: number;
}

export type LocationState = "off" | "finding" | "on" | "outside" | "blocked" | "failed";

function inDavao({ lat, lng }: UserPosition): boolean {
  const [[west, south], [east, north]] = DAVAO_MAX_BOUNDS;
  return lng >= west && lng <= east && lat >= south && lat <= north;
}

/** Phones sometimes slip in a rough reading between good ones. Keep the good one for a while. */
const KEEP_GOOD_FIX_MS = 20_000;

/** Follows the rider as they move, anywhere in the world. Outside Davao, usePlaceName sends a rounded position to OpenStreetMap to name the place. */
export function useUserLocation() {
  const [wanted, setWanted] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LocationState>("off");
  const [position, setPosition] = useState<UserPosition | null>(null);

  const start = useCallback(() => {
    setWanted(true);
    setAttempt((n) => n + 1);
  }, []);

  // Riders who already said yes should not have to tap again on every visit.
  useEffect(() => {
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((permission) => permission.state === "granted" && setWanted(true))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!wanted) return;
    if (!navigator.geolocation) {
      setState("failed");
      return;
    }
    setState((s) => (s === "on" || s === "outside" ? s : "finding"));
    let best: { accuracy: number; at: number } | null = null;
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const next = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy };
        const now = Date.now();
        if (best && next.accuracy > best.accuracy * 3 && now - best.at < KEEP_GOOD_FIX_MS) return;
        best = { accuracy: next.accuracy, at: now };
        setPosition(next);
        setState(inDavao(next) ? "on" : "outside");
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setPosition(null);
          setState("blocked");
        } else {
          // A missed update does not undo a position we already have.
          setState((s) => (s === "on" || s === "outside" ? s : "failed"));
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 }
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [wanted, attempt]);

  return { position, state, start };
}
