import { useQuery } from "@tanstack/react-query";
import { liveService } from "@/services/liveService";

/** After a failure keep asking, so the page recovers by itself when the server returns. */
const retryWhileFailing = (query: { state: { status: string } }) =>
  query.state.status === "error" ? 5_000 : false;

export function useLiveMapData() {
  const metaQuery = useQuery({
    queryKey: ["live-meta"],
    queryFn: () => liveService.getMeta(),
    refetchInterval: 60_000,
  });

  const timetableQuery = useQuery({
    queryKey: ["timetable"],
    queryFn: () => liveService.getTimetable(),
    staleTime: Infinity,
    refetchInterval: retryWhileFailing,
  });

  const routesQuery = useQuery({
    queryKey: ["live-routes"],
    queryFn: () => liveService.getRoutes(),
    staleTime: 60_000,
    refetchInterval: retryWhileFailing,
  });

  const stopsQuery = useQuery({
    queryKey: ["live-stops"],
    queryFn: () => liveService.getStops(),
    staleTime: 60_000,
    refetchInterval: retryWhileFailing,
  });

  return { metaQuery, timetableQuery, routesQuery, stopsQuery };
}
