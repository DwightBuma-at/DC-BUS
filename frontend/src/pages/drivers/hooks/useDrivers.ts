import { useQuery } from "@tanstack/react-query";
import { fleetService } from "@/services/fleetService";

export function useDrivers() {
  return useQuery({
    queryKey: ["drivers"],
    queryFn: () => fleetService.listDrivers(),
  });
}
