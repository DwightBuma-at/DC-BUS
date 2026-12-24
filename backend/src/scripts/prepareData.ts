import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.resolve(__dirname, "../../data");
const geomDir = path.join(dataDir, "geometry");
const cachePath = path.join(dataDir, ".nominatim-cache.json");

const USER_AGENT =
  process.env.DATA_PREP_USER_AGENT ??
  "DCBusLive-DataPrep/1.0 (Davao City Interim Bus Service Commuter App)";

// The urban strip DC Bus actually runs in (Toril - Mintal - Roxas - Panacan).
// Searching the whole city region matched namesakes 15-25 km away and bent routes around them.
const SERVICE_AREA = { west: 125.48, east: 125.68, south: 6.99, north: 7.165 };

interface RouteDefinition {
  code: string;
  corridor: "South" | "North";
  name: string;
  amStops: string[];
  pmStops: string[];
  amNote?: string;
  pmNote?: string;
}

const ROUTE_DEFINITIONS: RouteDefinition[] = [
  {
    code: "R102",
    corridor: "South",
    name: "Toril - GE Torres (Sandawa)",
    amStops: [
      "Toril District Hall",
      "SPED Bangkal",
      "Tahimik Ave. Matina",
      "Matina Crossing (Central Convenience Store)",
      "Kawayan Drive",
      "DGT",
      "Water District Matina",
      "GE Torres (Sandawa)",
    ],
    pmStops: [
      "GE Torres (Sandawa)",
      "Alorica Davao",
      "Shrine Hills Matina",
      "Kawayan Drive",
      "Matina Crossing (Talomo Police Station)",
      "Tahimik Ave. Matina",
      "SPED Bangkal",
      "Shell Bangkal",
      "Coke Ulas",
      "Mercury Puan",
      "Apo Golf",
      "Shell Bago Aplaya",
      "IWHA",
      "GTH",
      "Toril District Hall",
    ],
  },
  {
    code: "R103",
    corridor: "South",
    name: "Toril - Roxas",
    amStops: ["Toril District Hall", "Red Cross Roxas"],
    amNote: "Stops between Toril District Hall and Red Cross Roxas are not known.",
    pmStops: [
      "Red Cross Roxas",
      "Felcris Centrale",
      "Yellow Fin Quimpo",
      "Coastal Road Times Beach",
      "Shell Bago Aplaya",
      "IWHA",
      "GTH",
      "Toril District Hall",
    ],
  },
  {
    code: "R402",
    corridor: "South",
    name: "Mintal - GE Torres (Sandawa)",
    amStops: [
      "Mintal Palengke",
      "SPED Bangkal",
      "Tahimik Ave. Matina",
      "Matina Crossing (Central Convenience Store)",
      "Kawayan Drive",
      "DGT",
      "Water District Matina",
      "GE Torres (Sandawa)",
    ],
    pmStops: [
      "GE Torres (Sandawa)",
      "Alorica Davao",
      "Shrine Hills Matina",
      "Kawayan Drive",
      "Matina Crossing (Talomo Police Station)",
      "Tahimik Ave. Matina",
      "SPED Bangkal",
      "Shell Bangkal",
      "Wellspring Village",
      "Catalunan Pequeno",
      "Mintal Palengke",
    ],
  },
  {
    code: "R403",
    corridor: "South",
    name: "Mintal - Roxas",
    amStops: [
      "Mintal Palengke",
      "SPED Bangkal",
      "Tahimik Ave. Matina",
      "Matina Crossing (Central Convenience Store)",
      "Kawayan Drive",
      "DGT",
      "Water District Matina",
      "Pichon St. cor. Quirino Ave.",
      "Grand Menseng Hotel",
      "CM Recto Ave.",
    ],
    pmStops: [
      "San Pedro St.",
      "Alorica Davao",
      "Shrine Hills Matina",
      "Kawayan Drive",
      "Matina Crossing (Talomo Police Station)",
      "Tahimik Ave. Matina",
      "SPED Bangkal",
      "Shell Bangkal",
      "Wellspring Village",
      "Catalunan Pequeno",
      "Mintal Palengke",
    ],
  },
  {
    code: "R503",
    corridor: "South",
    name: "Bangkal - Roxas",
    amStops: [
      "Hope Ave. Bangkal",
      "SPED Bangkal",
      "Tahimik Ave. Matina",
      "Matina Crossing (Central Convenience Store)",
      "Kawayan Drive",
      "DGT",
      "Water District Matina",
      "Pichon St. cor. Quirino Ave.",
      "Grand Menseng Hotel",
      "CM Recto Ave.",
    ],
    pmStops: [
      "San Pedro St.",
      "Alorica Davao",
      "Shrine Hills Matina",
      "Kawayan Drive",
      "Matina Crossing (Talomo Police Station)",
      "Tahimik Ave. Matina",
      "SPED Bangkal",
      "Shell Bangkal",
      "Hope Ave. Bangkal",
    ],
  },
  {
    code: "R603",
    corridor: "North",
    name: "Buhangin - Roxas",
    amStops: [
      "Jollibee Cabantian",
      "NHA Buhangin",
      "Buhangin Gym",
      "Ladislawa",
      "Red Cross Roxas",
    ],
    pmStops: ["Red Cross Roxas", "JP Laurel Flyover", "Ladislawa", "Buhangin"],
    pmNote: "Final stops after Buhangin are not known.",
  },
  {
    code: "R763",
    corridor: "North",
    name: "Panacan (via Buhangin) - Roxas",
    amStops: [
      "Panacan Depot",
      "Sta. Lucia Mall",
      "McDo Pag-IBIG",
      "NHA Buhangin",
      "Buhangin Gym",
      "Ladislawa",
      "Red Cross Roxas",
    ],
    pmStops: [
      "Red Cross Roxas",
      "JP Laurel Flyover",
      "Ladislawa",
      "Milan Buhangin",
      "NHA Buhangin",
      "Laverna",
      "Landmark",
      "Panacan Ave.",
      "DavSam Ferry Terminal",
      "Panacan Depot",
    ],
  },
  {
    code: "R783",
    corridor: "North",
    name: "Panacan (via Angliongto) - Roxas",
    amStops: [
      "Panacan Depot",
      "Sta. Lucia Mall",
      "McDo Pag-IBIG",
      "Punad Bypass",
      "Angliongto Arcade",
      "Philippine Nikkei Jin Kai International School",
      "Carmelite Lanang",
      "Merco Cabaguio",
      "Agdao Flyover",
      "Sta. Ana Sobrecarey",
      "Red Cross Roxas",
    ],
    pmStops: [
      "Red Cross Roxas",
      "Sta. Ana Sobrecarey",
      "Agdao Flyover",
      "Jerome R. Castillo",
      "Nova Tierra",
      "Sasa Palengke",
      "DavSam Ferry Terminal",
      "Panacan Depot",
    ],
  },
  {
    code: "R793",
    corridor: "North",
    name: "Panacan (via R. Castillo) - Roxas",
    amStops: [
      "Panacan Depot",
      "Sasa Palengke",
      "Sulpicio Rd. Sasa",
      "Dona Salud",
      "Old Airport",
      "Petron Dona Pilar",
      "Nova Tierra",
      "Jerome R. Castillo",
      "Agdao Flyover",
      "Sta. Ana Sobrecarey",
      "Red Cross Roxas",
    ],
    pmStops: [
      "Red Cross Roxas",
      "Sta. Ana Sobrecarey",
      "Agdao Flyover",
      "Starbucks Damosa",
      "Angliongto Arcade",
      "Punad Bypass",
      "Laverna",
      "Landmark",
      "Panacan Ave.",
    ],
  },
];

// Cleaner search queries for Nominatim (still strictly OSM lookups, never invented coords)
const SEARCH_HINTS: Record<string, string[]> = {
  "DGT": ["Davao Global Township, Davao City", "Matina, Davao City"],
  "GE Torres (Sandawa)": ["Sandawa, Davao City", "G.E. Torres, Davao City"],
  "Matina Crossing (Central Convenience Store)": ["Matina Crossing, Davao City"],
  "Matina Crossing (Talomo Police Station)": ["Talomo Police Station, Davao City", "Matina Crossing, Davao City"],
  "Red Cross Roxas": ["Philippine Red Cross, Roxas Avenue, Davao City", "Roxas Avenue, Davao City"],
  "Water District Matina": ["Davao City Water District, Matina, Davao City"],
  "Pichon St. cor. Quirino Ave.": ["A. Pichon Street, Davao City"],
  "CM Recto Ave.": ["Claro M. Recto Avenue, Davao City"],
  "San Pedro St.": ["San Pedro Street, Davao City"],
  "JP Laurel Flyover": ["J.P. Laurel Avenue, Bajada, Davao City"],
  "Sta. Ana Sobrecarey": ["Sobrecarey Street, Davao City", "Santa Ana Avenue, Davao City"],
  "DavSam Ferry Terminal": ["Sasa Wharf, Davao City", "Panacan, Davao City"],
  "Panacan Depot": ["Panacan, Davao City"],
  "GTH": ["Gaisano Grand Mall of Toril, Davao City", "Toril, Davao City"],
  "IWHA": ["IWHA, Toril, Davao City", "Bago Aplaya, Davao City"],
  "Coastal Road Times Beach": ["Times Beach, Davao City"],
  "Yellow Fin Quimpo": ["Quimpo Boulevard, Davao City"],
  "Coke Ulas": ["Ulas, Davao City"],
  "Mercury Puan": ["Puan, Davao City"],
  "McDo Pag-IBIG": ["Buhangin, Davao City"],
  "Punad Bypass": ["Cabantian, Davao City"],
  "Merco Cabaguio": ["Cabaguio Avenue, Davao City"],
  "Jerome R. Castillo": ["R. Castillo Street, Agdao, Davao City"],
  "Sulpicio Rd. Sasa": ["Sasa, Davao City"],
  "Petron Dona Pilar": ["Dona Pilar, Sasa, Davao City"],
  "Starbucks Damosa": ["Damosa, Lanang, Davao City"],
  "Carmelite Lanang": ["Carmelite Monastery, Lanang, Davao City"],
  "Milan Buhangin": ["Milan, Buhangin, Davao City"],
  "Laverna": ["Laverna Hills, Buhangin, Davao City"],
  "Landmark": ["Landmark, Panacan, Davao City"],
};

// Positions checked by hand against OpenStreetMap landmarks and moved to the road the bus drives on.
// These win over the name search, which tends to answer with the middle of a village.
// null = we could not confirm where the stop is, so it is listed but not drawn.
const STOP_POSITIONS: Record<string, [lat: number, lng: number, landmark: string] | null> = {
  "Toril District Hall": [7.01887, 125.4972, "Toril District Hall, Agton Street"],
  "SPED Bangkal": [7.06156, 125.56088, "SPED Area, MacArthur Highway"],
  "Tahimik Ave. Matina": [7.06102, 125.56344, "Tahimik corner MacArthur Highway"],
  "Matina Crossing (Central Convenience Store)": [7.05751, 125.57174, "Central Convenience Store, MacArthur Highway"],
  "Matina Crossing (Talomo Police Station)": [7.05919, 125.56783, "Talomo Police Station, MacArthur Highway"],
  "Kawayan Drive": [7.05556, 125.57614, "Kawayan Drive corner MacArthur Highway"],
  "DGT": [7.05947, 125.58302, "Davao Global Township, MacArthur Highway side"],
  "Water District Matina": [7.06119, 125.59071, "Davao City Water District, MacArthur Highway side"],
  "GE Torres (Sandawa)": [7.06096, 125.60136, "G. E. Torres Street, Sandawa"],
  "Alorica Davao": [7.0617, 125.5917, "Matina IT Park, MacArthur Highway"],
  "Shrine Hills Matina": [7.05817, 125.57995, "Shrine Hills entrance, MacArthur Highway"],
  "Shell Bangkal": [7.06058, 125.55489, "Shell Bangkal, MacArthur Highway"],
  "Coke Ulas": [7.05349, 125.54431, "Coca-Cola Ulas Sales Office, MacArthur Highway"],
  "Mercury Puan": [7.05222, 125.54295, "Mercury Drug Puan, MacArthur Highway"],
  "Apo Golf": [7.04479, 125.53249, "Apo Golf side of MacArthur Highway"],
  "Shell Bago Aplaya": [7.04223, 125.52866, "Shell Bago Aplaya, MacArthur Highway"],
  "IWHA": [7.03127, 125.51255, "Iwha corner MacArthur Highway"],
  "GTH": [7.0132, 125.49009, "Gaisano Grand Toril, MacArthur Highway"],
  "Red Cross Roxas": [7.07262, 125.61157, "Philippine Red Cross, Roxas Avenue"],
  "Felcris Centrale": [7.05982, 125.60855, "Felcris Centrale, Quimpo Boulevard"],
  "Yellow Fin Quimpo": [7.05541, 125.59969, "Yellow Fin Seafood Restaurant, Quimpo Boulevard"],
  "Mintal Palengke": [7.09144, 125.50297, "Mintal Palengke bus stop"],
  "Wellspring Village": [7.07236, 125.52101, "Wellspring Village side of Davao-Bukidnon Road"],
  "Catalunan Pequeno": [7.07385, 125.51906, "Catalunan Pequeño, Davao-Bukidnon Road"],
  "Pichon St. cor. Quirino Ave.": [7.06828, 125.60275, "A. Pichon Street corner E. Quirino Avenue"],
  "Grand Menseng Hotel": [7.06468, 125.6067, "Grand Men Seng Hotel, A. Pichon Street"],
  "Hope Ave. Bangkal": [7.06054, 125.55471, "Hope Avenue corner MacArthur Highway"],
  "Jollibee Cabantian": [7.12767, 125.61988, "Jollibee Cabantian, Cabantian Road"],
  "NHA Buhangin": [7.11526, 125.62407, "NHA side of C. P. Garcia Highway"],
  "Buhangin Gym": [7.10953, 125.61582, "Buhangin District Hall bus stop, C. P. Garcia Highway"],
  "Ladislawa": [7.09855, 125.61486, "Ladislawa Avenue entrance"],
  "Milan Buhangin": [7.10891, 125.6138, "Milan, C. P. Garcia Highway"],
  "Sta. Lucia Mall": [7.1326, 125.64266, "Sta. Lucia Mall, C. P. Garcia Highway"],
  "McDo Pag-IBIG": [7.12587, 125.63399, "McDonald's beside Pag-IBIG Subdivision, C. P. Garcia Highway"],
  "Landmark": [7.14098, 125.6517, "Landmark 3 side of C. P. Garcia Highway"],
  "Philippine Nikkei Jin Kai International School": [7.10232, 125.63282, "Philippine Nikkei Jin Kai International School, Angliongto Road"],
  "Carmelite Lanang": [7.10017, 125.62913, "Carmelite Monastery, J. P. Laurel Avenue"],
  "Merco Cabaguio": [7.09637, 125.62067, "Merco, J. P. Cabaguio Avenue"],
  "Sta. Ana Sobrecarey": [7.07693, 125.61949, "Sobrecarey Street corner Santa Ana Avenue"],
  "Jerome R. Castillo": [7.09679, 125.63807, "Jerome, R. Castillo Street"],
  "Nova Tierra": [7.10998, 125.64881, "Nova Tierra Square, Lanang"],
  "Sasa Palengke": [7.13473, 125.66158, "Sasa Wet Market, Davao-Agusan Highway"],
  "Sulpicio Rd. Sasa": [7.12743, 125.6618, "Sulpicio Road corner Davao-Agusan Highway"],
  "Dona Salud": [7.12245, 125.65905, "Doña Salud side of Davao-Agusan Highway"],
  "Petron Dona Pilar": [7.11416, 125.65224, "Petron, Davao-Agusan Highway"],
  "Starbucks Damosa": [7.10311, 125.63277, "Starbucks Damosa, Angliongto Road"],
  "Panacan Depot": [7.15167, 125.65904, "Panacan, Davao-Agusan Highway"],
  "DavSam Ferry Terminal": [7.14598, 125.66123, "Davsam Ferry Terminal entrance, Davao-Agusan Highway"],
  "Old Airport": null,
  "Laverna": null,
  "Angliongto Arcade": null,
};

function slugify(name: string): string {
  return (
    "STP-" +
    name
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 28)
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface CacheEntry {
  lat: number | null;
  lng: number | null;
  display_name?: string;
}

function loadCache(): Record<string, CacheEntry> {
  if (fs.existsSync(cachePath)) {
    return JSON.parse(fs.readFileSync(cachePath, "utf-8")) as Record<string, CacheEntry>;
  }
  return {};
}

function saveCache(cache: Record<string, CacheEntry>): void {
  fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2));
}

async function queryNominatim(query: string): Promise<CacheEntry> {
  const params = new URLSearchParams({
    q: query,
    format: "json",
    limit: "1",
    viewbox: `${SERVICE_AREA.west},${SERVICE_AREA.north},${SERVICE_AREA.east},${SERVICE_AREA.south}`,
    bounded: "1",
  });
  const url = `https://nominatim.openstreetmap.org/search?${params.toString()}`;
  const resp = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
  });
  if (!resp.ok) {
    return { lat: null, lng: null };
  }
  const results = (await resp.json()) as { lat: string; lon: string; display_name: string }[];
  if (results.length > 0) {
    return {
      lat: Number(results[0].lat),
      lng: Number(results[0].lon),
      display_name: results[0].display_name,
    };
  }
  return { lat: null, lng: null };
}

async function geocodeStop(name: string, cache: Record<string, CacheEntry>): Promise<CacheEntry> {
  const known = STOP_POSITIONS[name];
  if (known === null) return { lat: null, lng: null };
  if (known) return { lat: known[0], lng: known[1], display_name: known[2] };
  if (cache[name]) return cache[name];

  const queries = [
    `${name}, Davao City, Philippines`,
    ...(SEARCH_HINTS[name] ?? []),
  ];

  for (const q of queries) {
    await sleep(1100); // Respect Nominatim <= 1 req/sec
    const res = await queryNominatim(q);
    if (res.lat !== null && res.lng !== null) {
      cache[name] = res;
      saveCache(cache);
      return res;
    }
  }

  cache[name] = { lat: null, lng: null };
  saveCache(cache);
  return cache[name];
}

async function fetchDavaoBoundary(): Promise<void> {
  const outPath = path.join(dataDir, "davao-boundary.geojson");
  if (fs.existsSync(outPath)) {
    console.log("[data-prep] Using cached davao-boundary.geojson");
    return;
  }
  console.log("[data-prep] Fetching Davao City boundary from Nominatim...");
  await sleep(1100);
  const url =
    "https://nominatim.openstreetmap.org/search?q=Davao+City,+Philippines&format=geojson&polygon_geojson=1&limit=1";
  const resp = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (resp.ok) {
    const geojson = (await resp.json()) as { features?: unknown[] };
    if (geojson.features && geojson.features.length > 0) {
      fs.writeFileSync(outPath, JSON.stringify(geojson, null, 2));
      console.log("[data-prep] Saved davao-boundary.geojson");
      return;
    }
  }
  console.warn("[data-prep] Could not fetch Davao City boundary from Nominatim.");
}

type LngLat = [number, number];

interface OsrmRoute {
  geometry: { type: "LineString"; coordinates: LngLat[] };
  distance: number;
  legs: { distance: number; steps: { mode: string }[] }[];
}

/** A detour shorter than this is not worth another request. */
const DETOUR_M = 40;
/** How close the road must pass for a rider at the stop to reach the bus. */
const PASSES_BY_M = 60;

function metresBetween(a: LngLat, b: LngLat): number {
  return Math.hypot((a[0] - b[0]) * 110_470, (a[1] - b[1]) * 110_574);
}

function metresFromLine(pt: LngLat, line: LngLat[]): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = [(line[i - 1][0] - pt[0]) * 110_470, (line[i - 1][1] - pt[1]) * 110_574];
    const [bx, by] = [(line[i][0] - pt[0]) * 110_470, (line[i][1] - pt[1]) * 110_574];
    const lenSq = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = lenSq === 0 ? 0 : Math.min(1, Math.max(0, -(ax * (bx - ax) + ay * (by - ay)) / lenSq));
    best = Math.min(best, Math.hypot(ax + t * (bx - ax), ay + t * (by - ay)));
  }
  return best;
}

async function requestOsrm(label: string, coords: LngLat[]): Promise<OsrmRoute | null> {
  const coordStr = coords.map(([lng, lat]) => `${lng},${lat}`).join(";");
  await sleep(600);
  const resp = await fetch(
    `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson&steps=true`,
    { headers: { "User-Agent": USER_AGENT } }
  );
  if (!resp.ok) {
    console.warn(`[data-prep] OSRM failed for ${label}: HTTP ${resp.status}`);
    return null;
  }
  const data = (await resp.json()) as { code: string; routes?: OsrmRoute[] };
  if (data.code !== "Ok" || !data.routes?.length) {
    console.warn(`[data-prep] OSRM returned no route for ${label}`);
    return null;
  }
  return data.routes[0];
}

async function fetchOsrmGeometry(code: string, direction: "AM" | "PM", stops: LngLat[]): Promise<boolean> {
  const outPath = path.join(geomDir, `${code}-${direction}.geojson`);
  if (fs.existsSync(outPath)) {
    return true;
  }
  const label = `${code} ${direction}`;
  if (stops.length < 2) {
    console.warn(`[data-prep] ${label}: fewer than 2 mapped stops, skipping OSRM.`);
    return false;
  }

  let coords = stops;
  let route = await requestOsrm(label, coords);
  if (!route) return false;

  // A stop beside Sasa Wharf can snap to the pier and send the bus by ferry to Samal and back.
  // Route past that stop instead; it still gets its own marker on the map.
  for (;;) {
    const ferryLeg = route.legs.findIndex((leg) => leg.steps.some((step) => step.mode === "ferry"));
    if (ferryLeg === -1) break;
    // Never drop a terminal: blame the leg's other end if the ferry arrives at the last stop.
    const culprit = ferryLeg + 1 < coords.length - 1 ? ferryLeg + 1 : ferryLeg;
    if (culprit === 0) {
      console.warn(`[data-prep] ${label}: route needs a ferry, skipping.`);
      return false;
    }
    coords = coords.filter((_, i) => i !== culprit);
    route = await requestOsrm(label, coords);
    if (!route) return false;
  }

  // On a divided highway a stop can snap to the far lane, which adds a U-turn loop.
  // If the road passes the stop anyway, let the bus drive straight on.
  for (let i = 1; i < coords.length - 1; ) {
    const direct = metresBetween(coords[i - 1], coords[i]) + metresBetween(coords[i], coords[i + 1]);
    const driven = route.legs[i - 1].distance + route.legs[i].distance;
    if (driven - direct > DETOUR_M) {
      const without = coords.filter((_, j) => j !== i);
      const shorter = await requestOsrm(label, without);
      if (
        shorter &&
        route.distance - shorter.distance > DETOUR_M &&
        metresFromLine(coords[i], shorter.geometry.coordinates) < PASSES_BY_M
      ) {
        coords = without;
        route = shorter;
        // The gap before this point changed, so look at the previous stop again.
        i = Math.max(1, i - 1);
        continue;
      }
    }
    i++;
  }

  const feature = {
    type: "Feature",
    properties: { route_code: code, direction, distance_m: Math.round(route.distance) },
    geometry: route.geometry,
  };
  fs.writeFileSync(outPath, JSON.stringify(feature, null, 2));
  return true;
}

async function main() {
  fs.mkdirSync(geomDir, { recursive: true });
  const cache = loadCache();

  // 1. Collect unique stops
  const uniqueNames = new Set<string>();
  for (const r of ROUTE_DEFINITIONS) {
    r.amStops.forEach((s) => uniqueNames.add(s));
    r.pmStops.forEach((s) => uniqueNames.add(s));
  }

  console.log(`[data-prep] Geocoding ${uniqueNames.size} unique Davao City stops via Nominatim...`);
  const stopsOut: {
    code: string;
    name: string;
    lat: number | null;
    lng: number | null;
    coordinate_status: "verified" | "approximate" | "missing";
    osm_match?: string;
  }[] = [];

  const stopByName = new Map<string, (typeof stopsOut)[number]>();
  const missingStops: string[] = [];

  for (const name of uniqueNames) {
    const geo = await geocodeStop(name, cache);
    const status = geo.lat !== null && geo.lng !== null ? "approximate" : "missing";
    if (status === "missing") missingStops.push(name);
    const record = {
      code: slugify(name),
      name,
      lat: geo.lat,
      lng: geo.lng,
      coordinate_status: status as "approximate" | "missing",
      ...(geo.display_name ? { osm_match: geo.display_name } : {}),
    };
    stopsOut.push(record);
    stopByName.set(name, record);
  }

  fs.writeFileSync(path.join(dataDir, "stops.json"), JSON.stringify(stopsOut, null, 2));
  console.log(`[data-prep] Wrote ${stopsOut.length} stops (${missingStops.length} missing).`);

  // 2. Fetch Davao City boundary
  await fetchDavaoBoundary();

  // 3. Generate OSRM road-following geometry for each route & direction
  const failedGeometries: string[] = [];
  const routesOut = [];

  for (const def of ROUTE_DEFINITIONS) {
    const amCoords = def.amStops
      .map((n) => stopByName.get(n))
      .filter((s): s is NonNullable<typeof s> => Boolean(s && s.lat !== null && s.lng !== null))
      .map((s): [number, number] => [s.lng!, s.lat!]);

    const pmCoords = def.pmStops
      .map((n) => stopByName.get(n))
      .filter((s): s is NonNullable<typeof s> => Boolean(s && s.lat !== null && s.lng !== null))
      .map((s): [number, number] => [s.lng!, s.lat!]);

    const amOk = await fetchOsrmGeometry(def.code, "AM", amCoords);
    const pmOk = await fetchOsrmGeometry(def.code, "PM", pmCoords);
    if (!amOk) failedGeometries.push(`${def.code}-AM`);
    if (!pmOk) failedGeometries.push(`${def.code}-PM`);

    routesOut.push({
      code: def.code,
      corridor: def.corridor,
      name: def.name,
      pattern_status: "incomplete",
      service_hours: "Mon-Sat, 6:00-10:00 AM & 4:00-9:00 PM (Asia/Manila)",
      am_stops: def.amStops.map((n) => stopByName.get(n)!.code),
      pm_stops: def.pmStops.map((n) => stopByName.get(n)!.code),
      am_note: def.amNote ?? null,
      pm_note: def.pmNote ?? null,
      has_am_geometry: amOk,
      has_pm_geometry: pmOk,
    });
  }

  fs.writeFileSync(
    path.join(dataDir, "routes.json"),
    JSON.stringify(
      {
        updated_at: new Date().toISOString(),
        routes: routesOut,
      },
      null,
      2
    )
  );

  console.log("\n=== DC BUS DATA PREP REPORT ===");
  console.log(`Total unique stops: ${stopsOut.length}`);
  console.log(`Approximate (OSM):  ${stopsOut.length - missingStops.length}`);
  console.log(`Missing coords:     ${missingStops.length}`);
  if (missingStops.length > 0) {
    console.log("Missing stops (kept in list, omitted from map):");
    missingStops.forEach((s) => console.log(`  - ${s}`));
  }
  if (failedGeometries.length > 0) {
    console.log("Failed OSRM geometries (not replaced with straight lines):");
    failedGeometries.forEach((g) => console.log(`  - ${g}`));
  } else {
    console.log("All 18 route patterns (9 AM + 9 PM) generated road-following GeoJSON via OSRM.");
  }
}

void main();
