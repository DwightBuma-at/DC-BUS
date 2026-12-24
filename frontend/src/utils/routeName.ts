import type { Direction, LiveRoute } from "@/types/live";

export interface RouteEnds {
  outer: string;
  town: string;
  via: string | null;
}

/** "Panacan (via Buhangin) - Roxas" -> outer Panacan, town Roxas, via Buhangin */
export function routeEnds(route: LiveRoute): RouteEnds {
  const [left = route.name, right = ""] = route.name.split(" - ");
  const via = left.match(/\(via ([^)]+)\)/)?.[1] ?? null;
  return {
    outer: left.replace(/\s*\(via [^)]+\)/, "").trim(),
    town: right.trim(),
    via,
  };
}

/** Morning trips run into town, evening trips run back out. */
export function directionEnd(route: LiveRoute, direction: Direction): string {
  const { outer, town } = routeEnds(route);
  return direction === "AM" ? town : outer;
}

export function stopsFor(route: LiveRoute, direction: Direction) {
  return direction === "PM" ? route.pm_stop_details : route.am_stop_details;
}

export function geometryFor(route: LiveRoute, direction: Direction) {
  return direction === "PM"
    ? (route.pm_geometry ?? route.am_geometry)
    : (route.am_geometry ?? route.pm_geometry);
}
