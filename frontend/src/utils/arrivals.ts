import type { Direction, LiveBus, LiveRoute, TimetableTrip } from "@/types/live";
import { computeBusRouteProgress, type RouteProgressResult } from "@/utils/routeProgress";
import { directionEnd } from "@/utils/routeName";
import { formatMinuteOfDay } from "@/utils/time";

export interface Arrival {
  key: string;
  route: LiveRoute;
  towards: string;
  /** Set when a bus is already on its way. */
  bus: LiveBus | null;
  /** Minutes until it arrives. Null for a trip in the next service, which only has a clock time. */
  inMin: number | null;
  /** Clock time in minutes after midnight, Manila time. */
  atMin: number;
}

/** `direction` defaults to the service that is running, or the next one to run. */
export type ArrivalsAt = (stopCode: string, routeCode?: string, direction?: Direction) => Arrival[];

interface ArrivalInputs {
  routes: LiveRoute[];
  buses: LiveBus[];
  trips: TimetableTrip[];
  direction: Direction;
  inService: boolean;
  /** Minutes after midnight, Manila time. */
  nowMin: number;
}

/**
 * Answers "what comes next at this stop": buses on the road first, then later trips from the timetable.
 * Some stops are only served in the morning or the evening. Those get their next service instead of nothing.
 */
export function buildArrivals({ routes, buses, trips, direction, inService, nowMin }: ArrivalInputs): ArrivalsAt {
  const byCode = new Map(routes.map((r) => [r.code, r]));
  const running = buses.flatMap((bus): { bus: LiveBus; route: LiveRoute; progress: RouteProgressResult }[] => {
    const route = byCode.get(bus.route_code ?? "");
    return route && bus.status === "live" ? [{ bus, route, progress: computeBusRouteProgress(bus, route) }] : [];
  });
  const scheduled = (from: TimetableTrip[], countDown: boolean, stopCode: string, routeCode?: string): Arrival[] =>
    from.flatMap((trip): Arrival[] => {
      const route = byCode.get(trip.route_code);
      const here = trip.stops.find((s) => s.stop_code === stopCode);
      if (!route || !here || (routeCode && route.code !== routeCode)) return [];
      return [
        {
          key: `trip-${trip.bus_number}-${trip.depart_min}`,
          route,
          towards: directionEnd(route, trip.direction),
          bus: null,
          inMin: countDown ? Math.max(1, Math.round(here.arrive_min - nowMin)) : null,
          atMin: here.arrive_min,
        },
      ];
    });
  const byDirection = { AM: trips.filter((t) => t.direction === "AM"), PM: trips.filter((t) => t.direction === "PM") };
  const later = byDirection[direction].filter((t) => !inService || t.depart_min > nowMin);

  const current = (stopCode: string, routeCode?: string): Arrival[] => {
    const arrivals = scheduled(later, inService, stopCode, routeCode);
    for (const { bus, route, progress } of running) {
      if (routeCode && route.code !== routeCode) continue;
      const here = progress.timeline.find((t) => t.stop.code === stopCode && t.state !== "passed");
      if (here?.etaMin == null) continue;
      arrivals.push({
        key: `bus-${bus.bus_id}`,
        route,
        towards: directionEnd(route, bus.direction),
        bus,
        inMin: here.etaMin,
        atMin: nowMin + here.etaMin,
      });
    }
    return arrivals;
  };

  return (stopCode, routeCode, wanted = direction) => {
    const other = direction === "AM" ? "PM" : "AM";
    const choices = [
      () => (wanted === direction ? current(stopCode, routeCode) : []),
      () => scheduled(byDirection[wanted === direction ? other : wanted], false, stopCode, routeCode),
      () => scheduled(byDirection[wanted], false, stopCode, routeCode),
    ];
    for (const choice of choices) {
      const arrivals = choice();
      if (arrivals.length > 0) return arrivals.sort((a, b) => a.atMin - b.atMin);
    }
    return [];
  };
}

/** "6 min" while it is close, "4:12 PM" once minutes stop being useful. */
export function etaText(arrival: Arrival | undefined): string | null {
  if (!arrival) return null;
  return arrival.inMin !== null && arrival.inMin < 60 ? `${arrival.inMin} min` : formatMinuteOfDay(arrival.atMin);
}
