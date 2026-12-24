import { useQuery } from "@tanstack/react-query";
import { ridershipService } from "@/services/ridershipService";
import { transitService } from "@/services/transitService";
import { tripsService } from "@/services/tripsService";

export function useDashboardData() {
  const tripsQuery = useQuery({
    queryKey: ["dashboard-trips"],
    queryFn: () => tripsService.listTrips(),
  });
  const ridershipQuery = useQuery({
    queryKey: ["dashboard-ridership-summary"],
    queryFn: () => ridershipService.getSummary(),
  });
  const routesQuery = useQuery({
    queryKey: ["dashboard-routes"],
    queryFn: () => transitService.listRoutes(),
  });
  return { tripsQuery, ridershipQuery, routesQuery };
}
