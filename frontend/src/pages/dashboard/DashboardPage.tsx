import { AlertTriangle, Bus, CalendarClock, Users } from "lucide-react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BaseMap, BusMarker, RouteLine } from "@/components/map";
import { Badge, Card, Spinner } from "@/components/ui";
import { useBusTracking } from "@/websocket/useBusTracking";
import { useDashboardData } from "./hooks/useDashboardData";

export function DashboardPage() {
  const { buses, status } = useBusTracking();
  const { tripsQuery, ridershipQuery, routesQuery } = useDashboardData();

  const liveCount = buses.filter((b) => b.status === "live").length;
  const staleOrOfflineCount = buses.filter((b) => b.status !== "live").length;
  const tripsToday = tripsQuery.data?.count ?? 0;
  const summary = ridershipQuery.data;
  const routes = routesQuery.data?.results ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Operations Dashboard</h1>
          <p className="text-sm text-slate-500">
            Real-time overview of Davao City Interim Bus Service (sample data)
          </p>
        </div>
        <Badge tone={status === "connected" ? "green" : "amber"}>WS: {status}</Badge>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Active Live Buses</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{liveCount}</p>
            </div>
            <span className="rounded-lg bg-emerald-50 p-2.5 text-emerald-600">
              <Bus className="h-5 w-5" />
            </span>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Stale / Offline</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{staleOrOfflineCount}</p>
            </div>
            <span className="rounded-lg bg-amber-50 p-2.5 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
            </span>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Trips Today</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{tripsToday}</p>
            </div>
            <span className="rounded-lg bg-blue-50 p-2.5 text-blue-600">
              <CalendarClock className="h-5 w-5" />
            </span>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Sample Boardings</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {summary?.total_boardings ?? 0}
              </p>
            </div>
            <span className="rounded-lg bg-purple-50 p-2.5 text-purple-600">
              <Users className="h-5 w-5" />
            </span>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card
          title="Hourly Ridership (Sample Data)"
          subtitle="Boardings and alightings across peak service hours"
        >
          {ridershipQuery.isLoading ? (
            <Spinner />
          ) : ridershipQuery.isError ? (
            <p className="text-sm text-red-600">Failed to load ridership chart.</p>
          ) : !summary || summary.by_hour.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No ridership records yet.</p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.by_hour}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="hour" tickFormatter={(h: number) => `${h}:00`} />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="boardings" name="Boardings" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="alightings" name="Alightings" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card
          title="Live Fleet Map"
          subtitle="Davao City — updates via WebSocket"
          action={
            <Link to="/live-tracking" className="text-xs font-medium text-blue-600 hover:underline">
              Full screen →
            </Link>
          }
        >
          <BaseMap className="h-72 w-full rounded-lg">
            {routes.map((route) => (
              <RouteLine key={route.id} route={route} />
            ))}
            {buses.map((bus) => (
              <BusMarker key={bus.bus_id} bus={bus} />
            ))}
          </BaseMap>
        </Card>
      </div>
    </div>
  );
}
