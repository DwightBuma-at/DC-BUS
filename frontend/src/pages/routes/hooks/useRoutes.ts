import { useQuery } from "@tanstack/react-query";
import { transitService } from "@/services/transitService";

export function useRoutes() {
  return useQuery({
    queryKey: ["routes"],
    queryFn: () => transitService.listRoutes(),
  });
}
