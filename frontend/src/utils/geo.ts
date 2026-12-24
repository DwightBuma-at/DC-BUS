export type LngLat = [number, number];

// Flat-earth scale at Davao's latitude (about 7.08 N). Error is well under 0.1% across the city.
const KM_PER_LAT = 110.574;
const KM_PER_LNG = 111.32 * Math.cos((7.08 * Math.PI) / 180);

export interface MeasuredLine {
  coords: LngLat[];
  /** Distance from the start to each vertex, in km. */
  cum: number[];
  total: number;
}

export function measureLine(coords: LngLat[]): MeasuredLine {
  const cum = [0];
  for (let i = 1; i < coords.length; i++) {
    const dx = (coords[i][0] - coords[i - 1][0]) * KM_PER_LNG;
    const dy = (coords[i][1] - coords[i - 1][1]) * KM_PER_LAT;
    cum.push(cum[i - 1] + Math.hypot(dx, dy));
  }
  return { coords, cum, total: cum[cum.length - 1] };
}

/**
 * Distance along the line of the closest point to `pt`.
 * Roads are often driven twice on one trip, so `fromKm` keeps stops in order and
 * `heading` (degrees) tells the two passes apart for a moving bus.
 */
export function locateOnLine(
  line: MeasuredLine,
  pt: LngLat,
  { fromKm = 0, heading }: { fromKm?: number; heading?: number } = {}
): number {
  const TIE_KM = 0.04;
  const WRONG_WAY_KM = 0.08;
  let bestScore = Infinity;
  let bestKm = fromKm;

  for (let i = 1; i < line.coords.length; i++) {
    if (line.cum[i] < fromKm) continue;
    const [aLng, aLat] = line.coords[i - 1];
    const dx = (line.coords[i][0] - aLng) * KM_PER_LNG;
    const dy = (line.coords[i][1] - aLat) * KM_PER_LAT;
    const px = (pt[0] - aLng) * KM_PER_LNG;
    const py = (pt[1] - aLat) * KM_PER_LAT;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq === 0 ? 0 : Math.min(1, Math.max(0, (px * dx + py * dy) / lenSq));
    const km = Math.max(fromKm, line.cum[i - 1] + t * Math.sqrt(lenSq));

    let score = Math.hypot(px - t * dx, py - t * dy);
    if (heading !== undefined) {
      const rad = (heading * Math.PI) / 180;
      if (dx * Math.sin(rad) + dy * Math.cos(rad) < 0) score += WRONG_WAY_KM;
    }

    // Prefer the earlier pass unless a later one is clearly closer.
    const isLaterPass = km - bestKm > 0.2;
    if (score < bestScore - (isLaterPass ? TIE_KM : 0)) {
      bestScore = score;
      bestKm = km;
    }
  }
  return bestKm;
}

export function sliceLine(line: MeasuredLine, fromKm: number, toKm: number): LngLat[] {
  if (toKm <= fromKm) return [];
  const out: LngLat[] = [pointAt(line, fromKm)];
  for (let i = 0; i < line.coords.length; i++) {
    if (line.cum[i] > fromKm && line.cum[i] < toKm) out.push(line.coords[i]);
  }
  out.push(pointAt(line, toKm));
  return out;
}

export function pointAt(line: MeasuredLine, km: number): LngLat {
  if (km <= 0) return line.coords[0];
  if (km >= line.total) return line.coords[line.coords.length - 1];
  const i = line.cum.findIndex((c) => c >= km);
  const span = line.cum[i] - line.cum[i - 1] || 1;
  const t = (km - line.cum[i - 1]) / span;
  const [aLng, aLat] = line.coords[i - 1];
  const [bLng, bLat] = line.coords[i];
  return [aLng + (bLng - aLng) * t, aLat + (bLat - aLat) * t];
}

/** Compass direction of travel at a distance along the line, in degrees. */
export function headingAt(line: MeasuredLine, km: number): number {
  let i = line.cum.findIndex((c) => c >= km);
  if (i < 1) i = i === -1 ? line.coords.length - 1 : 1;
  // Zero-length segments have no heading.
  while (i < line.coords.length - 1 && line.cum[i] === line.cum[i - 1]) i++;
  const [aLng, aLat] = line.coords[i - 1];
  const [bLng, bLat] = line.coords[i];
  const deg = (Math.atan2((bLng - aLng) * KM_PER_LNG, (bLat - aLat) * KM_PER_LAT) * 180) / Math.PI;
  return (deg + 360) % 360;
}

export function boundsOf(lines: LngLat[][]): [LngLat, LngLat] | null {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (const line of lines) {
    for (const [lng, lat] of line) {
      west = Math.min(west, lng);
      east = Math.max(east, lng);
      south = Math.min(south, lat);
      north = Math.max(north, lat);
    }
  }
  return west === Infinity ? null : [[west, south], [east, north]];
}

export function metresBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  return Math.hypot((a.lng - b.lng) * KM_PER_LNG, (a.lat - b.lat) * KM_PER_LAT) * 1000;
}

/** 340 -> "340 m", 1260 -> "1.3 km" */
export function formatDistance(metres: number): string {
  return metres < 950 ? `${Math.max(10, Math.round(metres / 10) * 10)} m` : `${(metres / 1000).toFixed(1)} km`;
}
