import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SERVICE_WINDOWS, tripsFor } from "../services/timetable.js";
import { loadRouteGeometry, loadRoutesFile, loadStopsData } from "../services/transitData.js";

export const SITE_DATA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../frontend/public/data");

/** The public data as plain files, so the site can be hosted without this backend. */
export function buildSiteData(): Record<string, unknown> {
  const { routes, updated_at } = loadRoutesFile();
  const stops = loadStopsData();
  const byCode = new Map(stops.map((s) => [s.code, s]));
  return {
    "routes.json": {
      count: routes.length,
      updated_at,
      results: routes.map((r) => ({
        ...r,
        live_bus_count: 0,
        am_stop_details: r.am_stops.map((code) => byCode.get(code)).filter(Boolean),
        pm_stop_details: r.pm_stops.map((code) => byCode.get(code)).filter(Boolean),
        am_geometry: loadRouteGeometry(r.code, "AM"),
        pm_geometry: loadRouteGeometry(r.code, "PM"),
      })),
    },
    "stops.json": { count: stops.length, results: stops },
    "timetable.json": {
      estimated: true,
      windows: SERVICE_WINDOWS,
      // Riders only ever see the number, so the fleet prefix stays behind.
      results: [...tripsFor("AM"), ...tripsFor("PM")].map((t) => ({ ...t, bus_number: t.bus_number.replace(/^\D+/, "") })),
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  fs.mkdirSync(SITE_DATA_DIR, { recursive: true });
  for (const [name, data] of Object.entries(buildSiteData())) {
    fs.writeFileSync(path.join(SITE_DATA_DIR, name), JSON.stringify(data) + "\n");
    console.log(`[export-site] ${name}`);
  }
}
