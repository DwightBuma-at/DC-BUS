import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge, Card, Spinner, Table, type Column } from "@/components/ui";
import type { RidershipRecord } from "@/types/models";
import { useRidership } from "./hooks/useRidership";

export function RidershipPage() {
  const { recordsQuery, summaryQuery } = useRidership();

  const columns: Column<RidershipRecord>[] = [
    { key: "date", header: "Date", render: (r) => r.date },
    { key: "hour", header: "Hour", render: (r) => `${String(r.hour).padStart(2, "0")}:00` },
    { key: "route", header: "Route", render: (r) => `${r.route_code} — ${r.route_name}` },
    { key: "stop", header: "Stop", render: (r) => r.stop_name },
    { key: "boardings", header: "Boardings", render: (r) => r.boardings },
    { key: "alightings", header: "Alightings", render: (r) => r.alightings },
    {
      key: "sample",
      header: "Source",
      render: (r) => (r.is_sample ? <Badge tone="amber">Sample</Badge> : <Badge tone="green">Actual</Badge>),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Ridership Analytics</h1>
        <p className="text-sm text-slate-500">Boardings and alightings by route and peak hour (sample data)</p>
      </div>

      <Card title="Boardings by Route (Sample Data)">
        {summaryQuery.isLoading ? (
          <Spinner />
        ) : summaryQuery.isError ? (
          <p className="text-sm text-red-600">Failed to load ridership summary.</p>
        ) : !summaryQuery.data || summaryQuery.data.by_route.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">No summary data available.</p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summaryQuery.data.by_route}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="route_code" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="boardings" name="Boardings" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey="alightings" name="Alightings" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <Card title="Ridership Records">
        {recordsQuery.isLoading ? (
          <Spinner label="Loading ridership records..." />
        ) : recordsQuery.isError ? (
          <p className="py-6 text-center text-sm text-red-600">Failed to load ridership records.</p>
        ) : (
          <Table
            columns={columns}
            data={recordsQuery.data?.results ?? []}
            rowKey={(r) => r.id}
            emptyMessage="No ridership records found."
          />
        )}
      </Card>
    </div>
  );
}
