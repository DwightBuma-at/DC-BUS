import { Badge, Card, Spinner, Table, type Column } from "@/components/ui";
import type { Trip } from "@/types/models";
import { formatManilaDateTime } from "@/utils/time";
import { useTrips } from "./hooks/useTrips";

export function TripsPage() {
  const { data, isLoading, isError } = useTrips();

  const columns: Column<Trip>[] = [
    { key: "bus", header: "Bus", render: (t) => <span className="font-semibold text-slate-900">{t.bus_number}</span> },
    { key: "route", header: "Route", render: (t) => `${t.route_code} — ${t.route_name}` },
    { key: "driver", header: "Driver", render: (t) => t.driver_name ?? "Unassigned" },
    {
      key: "scheduled",
      header: "Scheduled (PHT)",
      render: (t) => formatManilaDateTime(t.scheduled_start),
    },
    {
      key: "status",
      header: "Status",
      render: (t) => (
        <Badge
          tone={
            t.status === "in_progress"
              ? "green"
              : t.status === "scheduled"
                ? "blue"
                : t.status === "cancelled"
                  ? "red"
                  : "slate"
          }
        >
          {t.status.replace("_", " ")}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Trips</h1>
        <p className="text-sm text-slate-500">Scheduled and active bus assignments</p>
      </div>
      <Card>
        {isLoading ? (
          <Spinner label="Loading trips..." />
        ) : isError ? (
          <p className="py-6 text-center text-sm text-red-600">Failed to load trips.</p>
        ) : (
          <Table columns={columns} data={data?.results ?? []} rowKey={(t) => t.id} emptyMessage="No trips scheduled." />
        )}
      </Card>
    </div>
  );
}
