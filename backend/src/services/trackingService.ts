import { env } from "../config/env.js";
import { getDb } from "../db/database.js";
import { hashDeviceKey } from "../middleware/auth.js";
import { trackingHub, type PublicBusPosition } from "../ws/trackingHub.js";

export function computeTrackingStatus(recordedAtIso: string, nowMs = Date.now()): "live" | "stale" | "offline" {
  const ts = Date.parse(recordedAtIso);
  if (Number.isNaN(ts)) return "offline";
  const ageSeconds = Math.max(0, (nowMs - ts) / 1000);
  if (ageSeconds >= env.busOfflineSeconds) return "offline";
  if (ageSeconds >= env.busStaleSeconds) return "stale";
  return "live";
}

interface LatestRow {
  bus_id: number;
  bus_number: string;
  route_code: string | null;
  direction: string | null;
  lat: number;
  lng: number;
  speed_kph: number;
  heading: number;
  recorded_at: string;
  is_sample: number;
}

export function getPublicSnapshot(routeCode?: string): PublicBusPosition[] {
  const db = getDb();
  const demoFilter = env.demoMode ? "" : " AND b.is_sample = 0";
  const baseSql = `
    SELECT
      p.bus_id,
      b.number AS bus_number,
      r.code AS route_code,
      p.direction,
      p.lat,
      p.lng,
      p.speed_kph,
      p.heading,
      p.recorded_at,
      b.is_sample
    FROM bus_latest_positions p
    JOIN buses b ON b.id = p.bus_id
    LEFT JOIN routes r ON r.id = p.route_id
    WHERE 1=1 ${demoFilter}
  `;

  const rows = (
    routeCode
      ? db.prepare(`${baseSql} AND UPPER(r.code) = UPPER(?) ORDER BY b.number`).all(routeCode)
      : db.prepare(`${baseSql} ORDER BY b.number`).all()
  ) as unknown as LatestRow[];

  const nowMs = Date.now();
  return rows.map((row) => ({
    bus_id: row.bus_id,
    bus_number: row.bus_number,
    route_code: row.route_code,
    direction: row.direction === "PM" ? "PM" : "AM",
    lat: row.lat,
    lng: row.lng,
    speed_kph: Math.round(row.speed_kph * 10) / 10,
    heading: Math.round(row.heading * 10) / 10,
    recorded_at: row.recorded_at,
    status: computeTrackingStatus(row.recorded_at, nowMs),
    is_demo: Boolean(row.is_sample),
  }));
}

export interface DeviceRecord {
  id: number;
  bus_id: number;
  bus_number: string;
  bus_is_sample: number;
}

export function authenticateDevice(rawKey: string): DeviceRecord | null {
  if (!rawKey) return null;
  const db = getDb();
  const keyHash = hashDeviceKey(rawKey);
  const row = db
    .prepare(
      `SELECT d.id, d.bus_id, b.number AS bus_number, b.is_sample AS bus_is_sample
       FROM devices d
       JOIN buses b ON b.id = d.bus_id
       WHERE d.key_hash = ? AND d.is_active = 1`
    )
    .get(keyHash) as unknown as DeviceRecord | undefined;
  return row ?? null;
}

export interface IngestInput {
  device: DeviceRecord;
  lat: number;
  lng: number;
  speedKph: number;
  heading: number;
  recordedAt: string;
  routeCode?: string | null;
  direction?: "AM" | "PM";
}

export function ingestLocation(input: IngestInput): {
  id: number;
  bus_id: number;
  recorded_at: string;
  updated_latest: boolean;
} {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const direction: "AM" | "PM" = input.direction === "PM" ? "PM" : "AM";

  let routeId: number | null = null;
  let resolvedRouteCode: string | null = null;
  if (input.routeCode) {
    const routeRow = db
      .prepare("SELECT id, code FROM routes WHERE UPPER(code) = UPPER(?)")
      .get(input.routeCode) as unknown as { id: number; code: string } | undefined;
    if (routeRow) {
      routeId = routeRow.id;
      resolvedRouteCode = routeRow.code;
    }
  }

  const insertResult = db
    .prepare(
      `INSERT INTO bus_locations (bus_id, route_id, direction, lat, lng, speed_kph, heading, recorded_at, received_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.device.bus_id,
      routeId,
      direction,
      input.lat,
      input.lng,
      input.speedKph,
      input.heading,
      input.recordedAt,
      nowIso
    );

  db.prepare("UPDATE devices SET last_seen_at = ? WHERE id = ?").run(nowIso, input.device.id);

  const existing = db
    .prepare(
      `SELECT p.id, p.recorded_at, p.route_id, r.code AS route_code
       FROM bus_latest_positions p
       LEFT JOIN routes r ON r.id = p.route_id
       WHERE p.bus_id = ?`
    )
    .get(input.device.bus_id) as unknown as
    | { id: number; recorded_at: string; route_id: number | null; route_code: string | null }
    | undefined;

  let updatedLatest = false;
  const incomingMs = Date.parse(input.recordedAt);

  if (!existing) {
    db.prepare(
      `INSERT INTO bus_latest_positions (bus_id, route_id, direction, lat, lng, speed_kph, heading, recorded_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      input.device.bus_id,
      routeId,
      direction,
      input.lat,
      input.lng,
      input.speedKph,
      input.heading,
      input.recordedAt,
      nowIso
    );
    updatedLatest = true;
  } else if (incomingMs >= Date.parse(existing.recorded_at)) {
    const finalRouteId = routeId ?? existing.route_id;
    resolvedRouteCode = resolvedRouteCode ?? existing.route_code;
    db.prepare(
      `UPDATE bus_latest_positions
       SET route_id = ?, direction = ?, lat = ?, lng = ?, speed_kph = ?, heading = ?, recorded_at = ?, updated_at = ?
       WHERE bus_id = ?`
    ).run(
      finalRouteId,
      direction,
      input.lat,
      input.lng,
      input.speedKph,
      input.heading,
      input.recordedAt,
      nowIso,
      input.device.bus_id
    );
    updatedLatest = true;
  }

  if (updatedLatest && (env.demoMode || !input.device.bus_is_sample)) {
    trackingHub.broadcastLocation({
      bus_id: input.device.bus_id,
      bus_number: input.device.bus_number,
      route_code: resolvedRouteCode,
      direction,
      lat: input.lat,
      lng: input.lng,
      speed_kph: Math.round(input.speedKph * 10) / 10,
      heading: Math.round(input.heading * 10) / 10,
      recorded_at: input.recordedAt,
      status: computeTrackingStatus(input.recordedAt),
      is_demo: Boolean(input.device.bus_is_sample),
    });
  }

  return {
    id: Number(insertResult.lastInsertRowid),
    bus_id: input.device.bus_id,
    recorded_at: input.recordedAt,
    updated_latest: updatedLatest,
  };
}
