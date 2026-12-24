import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadRouteGeometry, loadRoutesFile, loadStopsData } from "./transitData.js";

const timetablePath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../data/timetable.json");

export type Direction = "AM" | "PM";

interface TimetableConfig {
  max_trips_per_bus: number;
  average_kph: number;
  return_kph: number;
  stop_seconds: number;
  turnaround_min: number;
  max_stagger_min: number;
  buses: Record<string, string[]>;
}

export interface TripStop {
  stop_code: string;
  /** Minutes after midnight, Manila time. */
  arrive_min: number;
}

export interface TimetableTrip {
  route_code: string;
  bus_number: string;
  direction: Direction;
  depart_min: number;
  end_min: number;
  /** Stops without a known position are left out, because we cannot time them. */
  stops: TripStop[];
}

export interface ScheduledPosition {
  bus_number: string;
  route_code: string;
  direction: Direction;
  lat: number;
  lng: number;
  heading: number;
  speed_kph: number;
}

/** Service windows in minutes after midnight, Manila time. */
export const SERVICE_WINDOWS: Record<Direction, { start: number; end: number }> = {
  AM: { start: 6 * 60, end: 10 * 60 },
  PM: { start: 16 * 60, end: 21 * 60 },
};

const KM_PER_LAT = 110.574;
const KM_PER_LNG = 111.32 * Math.cos((7.08 * Math.PI) / 180);

interface Pattern {
  coords: [number, number][];
  cum: number[];
  stops: { code: string; km: number }[];
}

let config: TimetableConfig | null = null;
const patterns = new Map<string, Pattern | null>();
const trips = new Map<Direction, TimetableTrip[]>();

export function loadTimetableConfig(): TimetableConfig {
  config ??= JSON.parse(fs.readFileSync(timetablePath, "utf-8")) as TimetableConfig;
  return config;
}

/** Every bus and the route it works, in bus-number order. */
export function fleet(): { busNumber: string; routeCode: string }[] {
  return Object.entries(loadTimetableConfig().buses)
    .flatMap(([routeCode, buses]) => buses.map((busNumber) => ({ busNumber, routeCode })))
    .sort((a, b) => a.busNumber.localeCompare(b.busNumber));
}

function loadPattern(routeCode: string, direction: Direction): Pattern | null {
  const key = `${routeCode}-${direction}`;
  const cached = patterns.get(key);
  if (cached !== undefined) return cached;

  const coords = loadRouteGeometry(routeCode, direction)?.geometry.coordinates;
  const route = loadRoutesFile().routes.find((r) => r.code === routeCode);
  let pattern: Pattern | null = null;
  if (coords && coords.length >= 2 && route) {
    const cum = [0];
    for (let i = 1; i < coords.length; i++) {
      const dx = (coords[i][0] - coords[i - 1][0]) * KM_PER_LNG;
      const dy = (coords[i][1] - coords[i - 1][1]) * KM_PER_LAT;
      cum.push(cum[i - 1] + Math.hypot(dx, dy));
    }
    const byCode = new Map(loadStopsData().map((s) => [s.code, s]));
    let fromKm = 0;
    const stops: Pattern["stops"] = [];
    for (const code of direction === "PM" ? route.pm_stops : route.am_stops) {
      const stop = byCode.get(code);
      if (!stop || stop.lat === null || stop.lng === null) continue;
      fromKm = kmOfStop(coords, cum, [stop.lng, stop.lat], fromKm);
      stops.push({ code, km: fromKm });
    }
    pattern = { coords, cum, stops };
  }
  patterns.set(key, pattern);
  return pattern;
}

/** Distance along the line of the point nearest a stop, never before `fromKm` so stops stay in order. */
function kmOfStop(coords: [number, number][], cum: number[], pt: [number, number], fromKm: number): number {
  let best = Infinity;
  let bestKm = fromKm;
  for (let i = 1; i < coords.length; i++) {
    if (cum[i] < fromKm) continue;
    const dx = (coords[i][0] - coords[i - 1][0]) * KM_PER_LNG;
    const dy = (coords[i][1] - coords[i - 1][1]) * KM_PER_LAT;
    const px = (pt[0] - coords[i - 1][0]) * KM_PER_LNG;
    const py = (pt[1] - coords[i - 1][1]) * KM_PER_LAT;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq === 0 ? 0 : Math.min(1, Math.max(0, (px * dx + py * dy) / lenSq));
    const km = Math.max(fromKm, cum[i - 1] + t * Math.sqrt(lenSq));
    const off = Math.hypot(px - t * dx, py - t * dy);
    // Roads can be driven twice in one trip: keep the first pass unless a later one is clearly closer.
    if (off < best - (km - bestKm > 0.2 ? 0.04 : 0)) {
      best = off;
      bestKm = km;
    }
  }
  return bestKm;
}

function buildTrips(direction: Direction): TimetableTrip[] {
  const cfg = loadTimetableConfig();
  const window = SERVICE_WINDOWS[direction];
  const out: TimetableTrip[] = [];

  fleet().forEach(({ busNumber, routeCode }, index) => {
    const pattern = loadPattern(routeCode, direction);
    if (!pattern) return;
    const km = pattern.cum[pattern.cum.length - 1];
    const dwell = cfg.stop_seconds / 60;
    const offsets = pattern.stops.map((s, i) => (s.km / cfg.average_kph) * 60 + i * dwell);
    const duration = (km / cfg.average_kph) * 60 + pattern.stops.length * dwell;
    const cycle = duration + (km / cfg.return_kph) * 60 + cfg.turnaround_min;

    // Spread each bus's trips over the whole service, and stagger the buses so they don't all leave at once.
    const spare = window.end - window.start - duration;
    const count = Math.min(cfg.max_trips_per_bus, Math.floor(spare / cycle) + 1);
    const stagger = Math.min(cfg.max_stagger_min, spare - (count - 1) * cycle);
    const interval = count > 1 ? (spare - stagger) / (count - 1) : 0;
    // Buses sharing a route are spaced evenly. Otherwise neighbouring routes take turns.
    const sharing = cfg.buses[routeCode];
    const lag =
      sharing.length > 1
        ? Math.min(stagger, (sharing.indexOf(busNumber) * interval) / sharing.length)
        : (stagger * (index % 3)) / 2;
    const first = window.start + lag;

    for (let n = 0; n < count; n++) {
      const depart = Math.floor(first + n * interval);
      out.push({
        route_code: routeCode,
        bus_number: busNumber,
        direction,
        depart_min: depart,
        end_min: depart + duration,
        stops: pattern.stops.map((s, i) => ({
          stop_code: s.code,
          arrive_min: Math.round((depart + offsets[i]) * 10) / 10,
        })),
      });
    }
  });
  return out.sort((a, b) => a.depart_min - b.depart_min);
}

export function tripsFor(direction: Direction): TimetableTrip[] {
  let list = trips.get(direction);
  if (!list) {
    list = buildTrips(direction);
    trips.set(direction, list);
  }
  return list;
}

/** Where each bus should be at a given time of day. Buses between trips are not on the road, so not returned. */
export function positionsAt(minuteOfDay: number): ScheduledPosition[] {
  const cfg = loadTimetableConfig();
  const direction: Direction = minuteOfDay < 12 * 60 ? "AM" : "PM";
  const dwell = cfg.stop_seconds / 60;

  return tripsFor(direction)
    .filter((trip) => minuteOfDay >= trip.depart_min && minuteOfDay <= trip.end_min)
    .flatMap((trip) => {
      const pattern = loadPattern(trip.route_code, direction);
      if (!pattern) return [];
      let left = minuteOfDay - trip.depart_min;
      let km = 0;
      let stopped = false;
      for (const stop of [...pattern.stops, { km: pattern.cum[pattern.cum.length - 1] }]) {
        const drive = ((stop.km - km) / cfg.average_kph) * 60;
        if (left < drive) {
          km += (left / 60) * cfg.average_kph;
          left = -1;
          break;
        }
        km = stop.km;
        left -= drive;
        if (left < dwell) {
          stopped = true;
          break;
        }
        left -= dwell;
      }
      return [
        {
          bus_number: trip.bus_number,
          route_code: trip.route_code,
          direction,
          ...sample(pattern, km),
          speed_kph: stopped ? 0 : cfg.average_kph,
        },
      ];
    });
}

function sample({ coords, cum }: Pattern, km: number): { lat: number; lng: number; heading: number } {
  let i = cum.findIndex((c) => c >= km);
  if (i < 1) i = i === -1 ? coords.length - 1 : 1;
  // Skip zero-length segments, which have no heading.
  while (i < coords.length - 1 && cum[i] === cum[i - 1]) i++;
  const [aLng, aLat] = coords[i - 1];
  const [bLng, bLat] = coords[i];
  const t = Math.min(1, Math.max(0, (km - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)));
  const heading = (Math.atan2((bLng - aLng) * KM_PER_LNG, (bLat - aLat) * KM_PER_LAT) * 180) / Math.PI;
  return {
    lat: Number((aLat + (bLat - aLat) * t).toFixed(6)),
    lng: Number((aLng + (bLng - aLng) * t).toFixed(6)),
    heading: Number(((heading + 360) % 360).toFixed(1)),
  };
}
