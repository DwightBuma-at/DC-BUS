import { useEffect, useState } from "react";
import { liveService } from "@/services/liveService";
import type { LiveBus } from "@/types/live";

const TICK_MS = 2000;
/** Preview time runs faster than real time, so a short look shows buses moving. */
const SPEED = 4;
/** Start a little into the service, once several buses are out. */
const LEAD_MIN = 25;

export interface Preview {
  buses: LiveBus[];
  minute: number;
}

/** Plays a service from the timetable while no buses are running. Null when off. */
export function usePreview(window_: { start: number; end: number } | null): Preview | null {
  const [preview, setPreview] = useState<Preview | null>(null);
  const start = window_?.start;
  const end = window_?.end;

  useEffect(() => {
    if (start === undefined || end === undefined) return;
    let minute = start + LEAD_MIN;
    let cancelled = false;

    const tick = async () => {
      const at = minute;
      minute += (TICK_MS / 60_000) * SPEED;
      if (minute > end) minute = start;
      try {
        const buses = await liveService.getTimetablePositions(at);
        if (!cancelled) setPreview({ buses, minute: at });
      } catch {
        // Keep the last positions; the next tick tries again.
      }
    };

    void tick();
    const timer = window.setInterval(() => void tick(), TICK_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      setPreview(null);
    };
  }, [start, end]);

  return start === undefined ? null : preview;
}
