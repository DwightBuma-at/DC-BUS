import { Radio } from "lucide-react";
import { useState } from "react";
import { BaseMap, BusMarker, RouteLine, StopMarker } from "@/components/map";
import { Badge, Card } from "@/components/ui";
import { formatManilaTime } from "@/utils/time";
import { useBusTracking } from "@/websocket/useBusTracking";
import { useLiveTrackingTransit } from "./hooks/useLiveTrackingTransit";

export function LiveTrackingPage() {
  const [selectedRoute, setSelectedRoute] = useState<string>("");
  const { buses, status, lastUpdatedAt } = useBusTracking(selectedRoute || undefined);
  const { routesQuery, stopsQuery } = useLiveTrackingTransit();

  const routes = routesQuery.data?.results ?? [];
  const stops = stopsQuery.data?.results ?? [];
  const visibleRoutes = selectedRoute
    ? routes.filter((r) => r.code === selectedRoute)
    : routes;

  const statusTone =
    status === "connected" ? "green" : status === "reconnecting" ? "amber" : "slate";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Live Tracking</h1>
          <p className="text-sm text-slate-500">
            Last update: {lastUpdatedAt ? `${formatManilaTime(lastUpdatedAt)} (Asia/Manila)` : "Waiting for telemetry..."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by route"
            value={selectedRoute}
            onChange={(e) => setSelectedRoute(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
          >
            <option value="">All Routes</option>
            {routes.map((r) => (
              <option key={r.code} value={r.code}>
                {r.code} — {r.name}
              </option>
            ))}
          </select>

          <Badge tone={statusTone}>
            <Radio className="mr-1 h-3 w-3" />
            {status}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        <div className="lg:col-span-3">
          <BaseMap className="h-[68vh] w-full rounded-xl border border-slate-200">
            {visibleRoutes.map((route) => (
              <RouteLine key={route.id} route={route} />
            ))}
            {stops.map((stop) => (
              <StopMarker key={stop.id} stop={stop} />
            ))}
            {buses.map((bus) => (
              <BusMarker key={bus.bus_id} bus={bus} />
            ))}
          </BaseMap>
        </div>

        <Card title={`Buses (${buses.length})`} subtitle="Live WebSocket feed">
          {buses.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No active buses reported yet. Run <code>npm run dev:sim</code> to simulate DEMO-01..DEMO-10.
            </p>
          ) : (
            <ul className="max-h-[58vh] space-y-2 overflow-y-auto pr-1">
              {buses.map((bus) => (
                <li
                  key={bus.bus_id}
                  className="rounded-lg border border-slate-200 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{bus.bus_number}</span>
                    <Badge
                      tone={
                        bus.status === "live"
                          ? "green"
                          : bus.status === "stale"
                            ? "amber"
                            : "slate"
                      }
                    >
                      {bus.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-slate-600">
                    Route: {bus.route_code ?? "—"} • {bus.speed_kph.toFixed(1)} km/h
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {formatManilaTime(bus.recorded_at)} PHT
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
