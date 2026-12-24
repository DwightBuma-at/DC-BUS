import { useQuery } from "@tanstack/react-query";
import { tripsService } from "@/services/tripsService";

export function useTrips() {
  return useQuery({
    queryKey: ["trips"],
    queryFn: () => tripsService.listTrips(),
  });
}
