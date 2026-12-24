import { useEffect, useMemo, useState } from "react";
import { HOSTED_WITHOUT_BACKEND } from "@/services/scheduleService";
import type { BusLiveStatus, LiveBus } from "@/types/live";
import {
  TrackingWebSocketClient,
  type BusLocationMessage,
  type TrackingServerMessage,
  type TrackingSocketCallbacks,
  type WsConnectionStatus,
} from "@/websocket/client";
import { ScheduleFeed } from "@/websocket/scheduleFeed";

function deriveStatus(recordedAt: string, nowMs: number): BusLiveStatus {
  const ts = Date.parse(recordedAt);
  if (Number.isNaN(ts)) return "offline";
  const ageSec = Math.max(0, (nowMs - ts) / 1000);
  if (ageSec >= 300) return "offline";
  if (ageSec >= 60) return "stale";
  return "live";
}

function toLiveBus(msg: BusLocationMessage, existing: LiveBus | undefined): LiveBus {
  return {
    bus_id: msg.bus_id,
    bus_number: msg.bus_number ?? existing?.bus_number ?? `BUS-${msg.bus_id}`,
    route_code: msg.route_code,
    direction: msg.direction ?? existing?.direction ?? "AM",
    lat: msg.lat,
    lng: msg.lng,
    speed_kph: msg.speed_kph,
    heading: msg.heading,
    recorded_at: msg.recorded_at,
    status: msg.status ?? "live",
    is_demo: msg.is_demo ?? existing?.is_demo ?? true,
  };
}

// Each bus reports in its own message; gather a burst into one render.
const BATCH_MS = 100;

export interface UseBusTrackingResult {
  buses: LiveBus[];
  status: WsConnectionStatus;
  lastUpdatedAt: string | null;
}

export function useBusTracking(routeCode?: string): UseBusTrackingResult {
  const [busMap, setBusMap] = useState<Record<number, LiveBus>>({});
  const [status, setStatus] = useState<WsConnectionStatus>("connecting");
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setBusMap({});
    let pending: BusLocationMessage[] = [];
    let flushTimer: number | null = null;

    const flush = () => {
      flushTimer = null;
      const batch = pending;
      pending = [];
      setBusMap((prev) => {
        const next = { ...prev };
        for (const msg of batch) next[msg.bus_id] = toLiveBus(msg, next[msg.bus_id]);
        return next;
      });
      setLastUpdatedAt(batch[batch.length - 1].recorded_at);
    };

    const callbacks: TrackingSocketCallbacks = {
      onStatusChange: (nextStatus) => {
        setStatus(nextStatus);
      },
      onMessage: (msg: TrackingServerMessage) => {
        if (msg.type === "tracking.snapshot") {
          const next: Record<number, LiveBus> = {};
          for (const bus of msg.buses) {
            next[bus.bus_id] = bus;
          }
          setBusMap(next);
          setLastUpdatedAt(new Date().toISOString());
        } else if (msg.type === "bus.location") {
          pending.push(msg);
          flushTimer ??= window.setTimeout(flush, BATCH_MS);
        }
      },
    };
    const client = HOSTED_WITHOUT_BACKEND
      ? new ScheduleFeed(callbacks)
      : new TrackingWebSocketClient(routeCode || undefined, callbacks);

    client.connect();
    return () => {
      if (flushTimer !== null) window.clearTimeout(flushTimer);
      client.dispose();
    };
  }, [routeCode]);

  const buses = useMemo(
    () =>
      Object.values(busMap)
        .map((b) => ({ ...b, status: deriveStatus(b.recorded_at, nowMs) }))
        .sort((a, b) => a.bus_number.localeCompare(b.bus_number)),
    [busMap, nowMs]
  );

  return { buses, status, lastUpdatedAt };
}
