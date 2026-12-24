import { useQuery } from "@tanstack/react-query";
import { transitService } from "@/services/transitService";

export function useStops() {
  return useQuery({
    queryKey: ["stops"],
    queryFn: () => transitService.listStops(),
  });
}
