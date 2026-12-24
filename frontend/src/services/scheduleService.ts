import axios from "axios";
import type { Direction, LiveBus, LiveRoute, LiveStop, ServiceMeta, Timetable } from "@/types/live";
import { headingAt, pointAt } from "@/utils/geo";
import { AVERAGE_KPH, measurePattern, STOP_MIN } from "@/utils/routeProgress";
import { manilaMinuteOfDay } from "@/utils/time";

/**
 * Everything the public site needs, without a backend: routes, stops and the timetable
 * are files (`npm run export-site`), and buses are placed by the clock.
 */
export const HOSTED_WITHOUT_BACKEND = import.meta.env.MODE === "static";

interface RoutesFile {
  count: number;
  updated_at: string;
  results: LiveRoute[];
}

const files = new Map<string, Promise<unknown>>();

function load<T>(name: string): Promise<T> {
  let file = files.get(name);
  if (!file) {
    file = axios.get<T>(`/data/${name}.json`).then((r) => r.data);
    // A failed download must not be remembered, so the next ask tries again.
    file.catch(() => files.delete(name));
    files.set(name, file);
  }
  return file as Promise<T>;
}

const getRoutes = () => load<RoutesFile>("routes");
const getStops = () => load<{ count: number; results: LiveStop[] }>("stops");
const getTimetable = () => load<Timetable>("timetable");

/** Same rules and wording as backend/src/services/serviceHours.ts. */
export function serviceStatus(nowMs = Date.now()): Omit<ServiceMeta, "demo_mode" | "data_updated_at"> {
  const minute = manilaMinuteOfDay(nowMs);
  const weekday = new Date(nowMs + 8 * 3_600_000).getUTCDay();
  const closed = (active_direction: Direction, service_label: string, next_service_label: string) => ({
    in_service: false,
    active_direction,
    service_label,
    next_service_label,
  });
  if (weekday === 0) return closed("AM", "No Sunday service", "Resumes Monday at 6:00 AM");
  if (minute < 6 * 60) return closed("AM", "Outside service hours", "AM service starts today at 6:00 AM");
  if (minute < 10 * 60) {
    return { in_service: true, active_direction: "AM", service_label: "AM Service (6:00–10:00 AM)", next_service_label: "PM service starts at 4:00 PM" };
  }
  if (minute < 16 * 60) return closed("PM", "Midday break", "PM service resumes today at 4:00 PM");
  if (minute < 21 * 60) {
    return { in_service: true, active_direction: "PM", service_label: "PM Service (4:00–9:00 PM)", next_service_label: "AM service resumes at 6:00 AM" };
  }
  return closed("AM", "Service ended for today", `Resumes ${weekday === 6 ? "Monday" : "tomorrow"} at 6:00 AM`);
}

/** How far along its route a bus is, `minutes` after leaving. */
function drivenKm(stopKm: number[], totalKm: number, minutes: number): { km: number; stopped: boolean } {
  let left = minutes;
  let km = 0;
  for (const next of [...stopKm, totalKm]) {
    const drive = ((next - km) / AVERAGE_KPH) * 60;
    if (left < drive) return { km: km + (left / 60) * AVERAGE_KPH, stopped: false };
    km = next;
    left -= drive;
    if (left < STOP_MIN) return { km, stopped: true };
    left -= STOP_MIN;
  }
  return { km, stopped: false };
}

/** Where the timetable puts every bus at a minute of the day. */
export async function getTimetablePositions(minute: number): Promise<LiveBus[]> {
  const [routes, timetable] = await Promise.all([getRoutes(), getTimetable()]);
  const direction: Direction = minute < 12 * 60 ? "AM" : "PM";
  const recorded_at = new Date().toISOString();

  return timetable.results
    .filter((t) => t.direction === direction && minute >= t.depart_min && minute <= t.end_min)
    .flatMap((trip): LiveBus[] => {
      const route = routes.results.find((r) => r.code === trip.route_code);
      const pattern = route && measurePattern(route, direction);
      if (!pattern) return [];
      const stopKm = pattern.stopKm.filter((km) => km !== null);
      const { km, stopped } = drivenKm(stopKm, pattern.line.total, minute - trip.depart_min);
      const [lng, lat] = pointAt(pattern.line, km);
      return [
        {
          bus_id: Number(trip.bus_number),
          bus_number: trip.bus_number,
          route_code: trip.route_code,
          direction,
          lat,
          lng,
          speed_kph: stopped ? 0 : AVERAGE_KPH,
          heading: headingAt(pattern.line, km),
          recorded_at,
          status: "live",
          is_demo: true,
        },
      ];
    });
}

export const scheduleService = {
  async getMeta(): Promise<ServiceMeta> {
    return { demo_mode: true, ...serviceStatus(), data_updated_at: (await getRoutes()).updated_at };
  },
  getRoutes,
  getStops,
  getTimetable,
  getTimetablePositions,
};
