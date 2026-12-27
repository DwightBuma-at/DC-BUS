import { useQuery } from "@tanstack/react-query";
import { getPlaceName } from "@/services/placeService";
import type { UserPosition } from "@/utils/useUserLocation";

/** The name of the place a rider is in. Looked up again only after they move about a kilometre. */
export function usePlaceName(position: UserPosition | null): { name: string | null; loading: boolean } {
  const cell = position && [position.lat.toFixed(2), position.lng.toFixed(2), position.accuracy > 3000];
  const { data, isLoading } = useQuery({
    queryKey: ["place-name", cell],
    queryFn: () => (position ? getPlaceName(position.lat, position.lng, position.accuracy) : null),
    enabled: position !== null,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
    retryDelay: 2000,
  });
  return { name: data ?? null, loading: isLoading };
}
