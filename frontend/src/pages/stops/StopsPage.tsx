import { Badge, Card, Spinner, Table, type Column } from "@/components/ui";
import type { Stop } from "@/types/models";
import { useStops } from "./hooks/useStops";

export function StopsPage() {
  const { data, isLoading, isError } = useStops();

  const columns: Column<Stop>[] = [
    { key: "code", header: "Code", render: (s) => <span className="font-mono text-xs">{s.code}</span> },
    { key: "name", header: "Stop Name", render: (s) => <span className="font-medium text-slate-900">{s.name}</span> },
    { key: "barangay", header: "Barangay", render: (s) => s.barangay || "—" },
    {
      key: "coords",
      header: "Coordinates",
      render: (s) => `${s.lat.toFixed(4)}, ${s.lng.toFixed(4)}`,
    },
    {
      key: "sample",
      header: "Source",
      render: (s) => (s.is_sample ? <Badge tone="amber">Sample</Badge> : <Badge tone="green">Verified</Badge>),
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Bus Stops</h1>
        <p className="text-sm text-slate-500">Stop locations across Davao City</p>
      </div>
      <Card>
        {isLoading ? (
          <Spinner label="Loading stops..." />
        ) : isError ? (
          <p className="py-6 text-center text-sm text-red-600">Failed to load stops.</p>
        ) : (
          <Table columns={columns} data={data?.results ?? []} rowKey={(s) => s.id} emptyMessage="No stops found." />
        )}
      </Card>
    </div>
  );
}
