import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.resolve(__dirname, "../../data");
const geomDir = path.join(dataDir, "geometry");

export interface StopData {
  code: string;
  name: string;
  lat: number | null;
  lng: number | null;
  coordinate_status: "verified" | "approximate" | "missing";
  routes?: string[];
}

export interface RouteData {
  code: string;
  corridor: "South" | "North";
  name: string;
  pattern_status: "incomplete" | "verified";
  service_hours: string;
  am_stops: string[];
  pm_stops: string[];
  am_note: string | null;
  pm_note: string | null;
  has_am_geometry: boolean;
  has_pm_geometry: boolean;
}

export interface RouteFile {
  updated_at: string;
  routes: RouteData[];
}

export interface GeoJsonLineFeature {
  type: "Feature";
  properties: {
    route_code: string;
    direction: "AM" | "PM";
    distance_m: number;
  };
  geometry: {
    type: "LineString";
    coordinates: [number, number][];
  };
}

let cachedStops: StopData[] | null = null;
let cachedRoutesFile: RouteFile | null = null;
const geomCache = new Map<string, GeoJsonLineFeature | null>();

export function clearTransitDataCache(): void {
  cachedStops = null;
  cachedRoutesFile = null;
  geomCache.clear();
}

export function loadStopsData(): StopData[] {
  if (cachedStops) return cachedStops;
  const stopsPath = path.join(dataDir, "stops.json");
  if (!fs.existsSync(stopsPath)) return [];
  const raw = JSON.parse(fs.readFileSync(stopsPath, "utf-8")) as StopData[];
  const routesFile = loadRoutesFile();

  const stopRoutes = new Map<string, Set<string>>();
  for (const r of routesFile.routes) {
    for (const sc of [...r.am_stops, ...r.pm_stops]) {
      const set = stopRoutes.get(sc) ?? new Set<string>();
      set.add(r.code);
      stopRoutes.set(sc, set);
    }
  }

  cachedStops = raw.map((s) => ({
    ...s,
    routes: Array.from(stopRoutes.get(s.code) ?? []).sort(),
  }));
  return cachedStops;
}

export function loadRoutesFile(): RouteFile {
  if (cachedRoutesFile) return cachedRoutesFile;
  const routesPath = path.join(dataDir, "routes.json");
  if (!fs.existsSync(routesPath)) {
    return { updated_at: new Date().toISOString(), routes: [] };
  }
  cachedRoutesFile = JSON.parse(fs.readFileSync(routesPath, "utf-8")) as RouteFile;
  return cachedRoutesFile;
}

export function loadRouteGeometry(
  code: string,
  direction: "AM" | "PM"
): GeoJsonLineFeature | null {
  const key = `${code.toUpperCase()}-${direction}`;
  if (geomCache.has(key)) return geomCache.get(key) ?? null;
  const filePath = path.join(geomDir, `${key}.geojson`);
  if (!fs.existsSync(filePath)) {
    geomCache.set(key, null);
    return null;
  }
  const parsed = JSON.parse(fs.readFileSync(filePath, "utf-8")) as GeoJsonLineFeature;
  geomCache.set(key, parsed);
  return parsed;
}

export function loadDavaoBoundary(): unknown | null {
  const boundaryPath = path.join(dataDir, "davao-boundary.geojson");
  if (!fs.existsSync(boundaryPath)) return null;
  return JSON.parse(fs.readFileSync(boundaryPath, "utf-8"));
}
