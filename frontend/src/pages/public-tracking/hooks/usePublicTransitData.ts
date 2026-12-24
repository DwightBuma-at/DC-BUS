import { useQuery } from "@tanstack/react-query";
import { transitService } from "@/services/transitService";

export function usePublicTransitData() {
  const routesQuery = useQuery({
    queryKey: ["public-routes"],
    queryFn: () => transitService.listRoutes(),
  });
  const stopsQuery = useQuery({
    queryKey: ["public-stops"],
    queryFn: () => transitService.listStops(),
  });
  return { routesQuery, stopsQuery };
}
