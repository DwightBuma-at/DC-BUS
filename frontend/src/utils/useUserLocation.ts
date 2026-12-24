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

/** Follows the rider as they move. The position stays in this browser and is never sent anywhere. */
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
    setState((s) => (s === "on" ? s : "finding"));
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const next = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy };
        const inside = inDavao(next);
        setPosition(inside ? next : null);
        setState(inside ? "on" : "outside");
      },
      (error) => setState(error.code === error.PERMISSION_DENIED ? "blocked" : "failed"),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20_000 }
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [wanted, attempt]);

  return { position, state, start };
}
