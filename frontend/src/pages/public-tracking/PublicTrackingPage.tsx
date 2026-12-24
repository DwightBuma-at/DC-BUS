import { Bus, Radio } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { BaseMap, BusMarker, RouteLine, StopMarker } from "@/components/map";
import { Badge } from "@/components/ui";
import { SERVICE_HOURS_LABEL } from "@/constants/davao";
import { formatManilaTime } from "@/utils/time";
import { useBusTracking } from "@/websocket/useBusTracking";
import { usePublicTransitData } from "./hooks/usePublicTransitData";

export function PublicTrackingPage() {
  const [selectedRoute, setSelectedRoute] = useState<string>("");
  const { buses, status, lastUpdatedAt } = useBusTracking(selectedRoute || undefined);
  const { routesQuery, stopsQuery } = usePublicTransitData();

  const routes = routesQuery.data?.results ?? [];
  const stops = stopsQuery.data?.results ?? [];
  const visibleRoutes = selectedRoute
    ? routes.filter((r) => r.code === selectedRoute)
    : routes;

  const statusTone =
    status === "connected" ? "green" : status === "reconnecting" ? "amber" : "slate";

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Bus className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-base font-bold text-slate-900">DC Bus Live Map</h1>
            <p className="text-xs text-slate-500">{SERVICE_HOURS_LABEL}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by route"
            value={selectedRoute}
            onChange={(e) => setSelectedRoute(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
          >
            <option value="">All Routes ({routes.length})</option>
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

          <Link
            to="/login"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Staff Login
          </Link>
        </div>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        <div className="relative flex-1">
          <BaseMap className="h-[65vh] w-full lg:h-[calc(100vh-61px)]">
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

        <aside className="w-full border-t border-slate-200 bg-white p-4 lg:w-80 lg:border-l lg:border-t-0">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Active Buses ({buses.length})</h2>
            <span className="text-[11px] text-slate-500">
              {lastUpdatedAt ? `${formatManilaTime(lastUpdatedAt)} PHT` : "Waiting..."}
            </span>
          </div>
          <p className="mb-3 rounded-md bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
            Sample data: route lines, stop coordinates, and DEMO buses are simulated for demonstration.
          </p>
          {buses.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No live bus positions yet. Start the simulator with <code>npm run dev:sim</code>.
            </p>
          ) : (
            <ul className="space-y-2 overflow-y-auto lg:max-h-[calc(100vh-200px)]">
              {buses.map((bus) => (
                <li
                  key={bus.bus_id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{bus.bus_number}</p>
                    <p className="text-slate-500">
                      {bus.route_code ?? "Unassigned"} • {bus.speed_kph.toFixed(0)} km/h
                    </p>
                  </div>
                  <Badge
                    tone={bus.status === "live" ? "green" : bus.status === "stale" ? "amber" : "slate"}
                  >
                    {bus.status}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
