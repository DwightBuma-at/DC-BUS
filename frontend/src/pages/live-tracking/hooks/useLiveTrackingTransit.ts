import { useQuery } from "@tanstack/react-query";
import { transitService } from "@/services/transitService";

export function useLiveTrackingTransit() {
  const routesQuery = useQuery({
    queryKey: ["live-routes"],
    queryFn: () => transitService.listRoutes(),
  });
  const stopsQuery = useQuery({
    queryKey: ["live-stops"],
    queryFn: () => transitService.listStops(),
  });
  return { routesQuery, stopsQuery };
}
