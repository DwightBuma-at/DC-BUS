import { useQuery } from "@tanstack/react-query";
import { ridershipService } from "@/services/ridershipService";

export function useRidership() {
  const recordsQuery = useQuery({
    queryKey: ["ridership-records"],
    queryFn: () => ridershipService.listRecords(),
  });
  const summaryQuery = useQuery({
    queryKey: ["ridership-summary"],
    queryFn: () => ridershipService.getSummary(),
  });
  return { recordsQuery, summaryQuery };
}
