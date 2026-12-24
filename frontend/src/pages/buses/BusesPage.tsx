import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Badge, Button, Card, Input, Modal, Spinner, Table, type Column } from "@/components/ui";
import { useAuthStore } from "@/store/authStore";
import type { Bus } from "@/types/models";
import { useBuses } from "./hooks/useBuses";

const busSchema = z.object({
  number: z.string().min(2, "Bus number is required"),
  plate: z.string().min(2, "Plate number is required"),
  capacity: z.coerce.number().int().min(10).max(120),
});

type BusForm = z.infer<typeof busSchema>;

export function BusesPage() {
  const { data, isLoading, isError, createBus } = useBuses();
  const user = useAuthStore((s) => s.user);
  const canEdit = user?.role === "admin" || user?.role === "dispatcher";
  const [modalOpen, setModalOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BusForm>({
    resolver: zodResolver(busSchema),
    defaultValues: { number: "", plate: "", capacity: 45 },
  });

  const onSubmit = async (values: BusForm) => {
    await createBus.mutateAsync({ ...values, status: "active" });
    reset();
    setModalOpen(false);
  };

  const columns: Column<Bus>[] = [
    {
      key: "number",
      header: "Bus Number",
      render: (b) => (
        <span className="font-semibold text-slate-900">
          {b.number}{" "}
          {b.is_sample && <Badge tone="amber">Sample</Badge>}
        </span>
      ),
    },
    { key: "plate", header: "Plate", render: (b) => b.plate },
    { key: "capacity", header: "Capacity", render: (b) => `${b.capacity} pax` },
    {
      key: "device",
      header: "GPS Device",
      render: (b) => (
        <Badge tone={b.has_device ? "green" : "slate"}>
          {b.has_device ? "Paired" : "None"}
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (b) => (
        <Badge tone={b.status === "active" ? "green" : b.status === "maintenance" ? "amber" : "slate"}>
          {b.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Fleet Buses</h1>
          <p className="text-sm text-slate-500">Manage registered buses and paired GPS devices</p>
        </div>
        {canEdit && (
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add Bus
          </Button>
        )}
      </div>

      <Card>
        {isLoading ? (
          <Spinner label="Loading buses..." />
        ) : isError ? (
          <p className="py-6 text-center text-sm text-red-600">Failed to load buses.</p>
        ) : (
          <Table
            columns={columns}
            data={data?.results ?? []}
            rowKey={(b) => b.id}
            emptyMessage="No buses registered yet."
          />
        )}
      </Card>

      <Modal open={modalOpen} title="Add New Bus" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Bus Number" placeholder="DC-101" error={errors.number?.message} {...register("number")} />
          <Input label="Plate Number" placeholder="DVO-2045" error={errors.plate?.message} {...register("plate")} />
          <Input
            label="Capacity"
            type="number"
            error={errors.capacity?.message}
            {...register("capacity")}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createBus.isPending}>
              {createBus.isPending ? "Saving..." : "Save Bus"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
