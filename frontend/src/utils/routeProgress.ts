import type { Direction, LiveBus, LiveRoute, LiveStop } from "@/types/live";
import { locateOnLine, measureLine, sliceLine, type LngLat, type MeasuredLine } from "@/utils/geo";
import { geometryFor, stopsFor } from "@/utils/routeName";

export type StopState = "passed" | "next" | "upcoming";

export interface TimelineStop {
  stop: LiveStop;
  state: StopState;
  etaMin: number | null;
}

export interface RouteProgressResult {
  /** How far along the route the bus is. */
  km: number;
  travelled: LngLat[];
  remaining: LngLat[];
  timeline: TimelineStop[];
  next: TimelineStop | null;
  destination: string;
}

export interface MeasuredPattern {
  line: MeasuredLine;
  /** Distance along the line per stop; null where the stop has no coordinates. */
  stopKm: (number | null)[];
}

// Average pace in city traffic, plus time at each stop. Matches backend/data/timetable.json.
// The bus's speed at this second would make the estimate jump at every red light.
export const AVERAGE_KPH = 22;
export const STOP_MIN = 25 / 60;
/** GPS drifts, so a stop only counts as passed once the bus is clearly beyond it. */
const PASSED_MARGIN_KM = 0.08;

const patternCache = new WeakMap<LiveRoute, Partial<Record<Direction, MeasuredPattern | null>>>();

export function measurePattern(route: LiveRoute, direction: Direction): MeasuredPattern | null {
  const cached = patternCache.get(route) ?? {};
  const hit = cached[direction];
  if (hit !== undefined) return hit;

  const coords = geometryFor(route, direction)?.geometry.coordinates;
  let pattern: MeasuredPattern | null = null;
  if (coords && coords.length >= 2) {
    const line = measureLine(coords);
    let fromKm = 0;
    const stopKm = stopsFor(route, direction).map((stop) => {
      if (stop.lat === null || stop.lng === null) return null;
      fromKm = locateOnLine(line, [stop.lng, stop.lat], { fromKm });
      return fromKm;
    });
    pattern = { line, stopKm };
  }
  cached[direction] = pattern;
  patternCache.set(route, cached);
  return pattern;
}

export function computeBusRouteProgress(bus: LiveBus, route: LiveRoute): RouteProgressResult {
  const pattern = measurePattern(route, bus.direction);
  const km = pattern ? locateOnLine(pattern.line, [bus.lng, bus.lat], { heading: bus.heading }) : 0;
  return progressAt(route, bus.direction, km, { moving: bus.status === "live" });
}

/** Where a bus `busKm` along the route stands against its stops. */
export function progressAt(
  route: LiveRoute,
  direction: Direction,
  busKm: number,
  { moving = true, marginKm = PASSED_MARGIN_KM }: { moving?: boolean; marginKm?: number } = {}
): RouteProgressResult {
  const stops = stopsFor(route, direction);
  const destination = stops[stops.length - 1]?.name ?? route.name;
  const pattern = measurePattern(route, direction);

  if (!pattern) {
    const timeline = stops.map((stop): TimelineStop => ({ stop, state: "upcoming", etaMin: null }));
    return { km: 0, travelled: [], remaining: [], timeline, next: null, destination };
  }

  const { line, stopKm } = pattern;
  const nextIndex = stopKm.findIndex((km) => km !== null && km >= busKm - marginKm);

  const timeline = stops.map((stop, i): TimelineStop => {
    const km = stopKm[i];
    const state: StopState =
      nextIndex === -1 || i < nextIndex ? "passed" : i === nextIndex ? "next" : "upcoming";
    const etaMin =
      state !== "passed" && km !== null && moving
        ? Math.max(1, Math.round((Math.max(0, km - busKm) / AVERAGE_KPH) * 60 + (i - nextIndex) * STOP_MIN))
        : null;
    return { stop, state, etaMin };
  });

  return {
    km: busKm,
    travelled: sliceLine(line, 0, busKm),
    remaining: sliceLine(line, busKm, line.total),
    timeline,
    next: timeline[nextIndex] ?? null,
    destination,
  };
}
