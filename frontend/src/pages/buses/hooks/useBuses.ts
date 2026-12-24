import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fleetService } from "@/services/fleetService";
import type { Bus } from "@/types/models";

export function useBuses() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["buses"],
    queryFn: () => fleetService.listBuses(),
  });
  const createMutation = useMutation({
    mutationFn: (payload: Pick<Bus, "number" | "plate" | "capacity" | "status">) =>
      fleetService.createBus(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["buses"] });
    },
  });
  return { ...query, createBus: createMutation };
}
