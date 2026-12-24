import { Polyline, Tooltip } from "react-leaflet";
import type { Route } from "@/types/models";

interface RouteLineProps {
  route: Route;
}

export function RouteLine({ route }: RouteLineProps) {
  if (!route.path_coordinates || route.path_coordinates.length < 2) {
    return null;
  }
  return (
    <Polyline
      positions={route.path_coordinates}
      pathOptions={{ color: route.color || "#2563eb", weight: 4, opacity: 0.75 }}
    >
      <Tooltip sticky>
        {route.code}: {route.name} {route.is_sample ? "(Sample line)" : ""}
      </Tooltip>
    </Polyline>
  );
}
