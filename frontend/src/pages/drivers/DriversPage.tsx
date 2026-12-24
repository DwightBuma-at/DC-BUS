import { Badge, Card, Spinner, Table, type Column } from "@/components/ui";
import type { Driver } from "@/types/models";
import { useDrivers } from "./hooks/useDrivers";

export function DriversPage() {
  const { data, isLoading, isError } = useDrivers();

  const columns: Column<Driver>[] = [
    {
      key: "name",
      header: "Driver Name",
      render: (d) => (
        <span className="font-medium text-slate-900">
          {d.full_name} {d.is_sample && <Badge tone="amber">Sample</Badge>}
        </span>
      ),
    },
    { key: "license", header: "License", render: (d) => <span className="font-mono text-xs">{d.license_number}</span> },
    { key: "phone", header: "Phone", render: (d) => d.phone || "—" },
    {
      key: "status",
      header: "Status",
      render: (d) => (
        <Badge tone={d.status === "active" ? "green" : d.status === "on_leave" ? "amber" : "slate"}>
          {d.status.replace("_", " ")}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Drivers</h1>
        <p className="text-sm text-slate-500">Registered drivers (private — never exposed on public tracking)</p>
      </div>
      <Card>
        {isLoading ? (
          <Spinner label="Loading drivers..." />
        ) : isError ? (
          <p className="py-6 text-center text-sm text-red-600">Failed to load drivers.</p>
        ) : (
          <Table columns={columns} data={data?.results ?? []} rowKey={(d) => d.id} emptyMessage="No drivers found." />
        )}
      </Card>
    </div>
  );
}
