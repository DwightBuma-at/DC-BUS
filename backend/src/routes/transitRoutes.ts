import { Router } from "express";
import { getDb } from "../db/database.js";

const router = Router();

// Public read-only for routes and stops (needed by public tracking map)
router.get("/routes", (_req, res) => {
  const db = getDb();
  const routes = db.prepare("SELECT * FROM routes ORDER BY code").all() as unknown as Record<
    string,
    unknown
  >[];

  const stopRows = db
    .prepare(
      `SELECT rs.id, rs.route_id, rs.stop_id, rs.direction, rs.sequence,
              s.code, s.name, s.lat, s.lng, s.barangay, s.is_active, s.is_sample
       FROM route_stops rs
       JOIN stops s ON s.id = rs.stop_id
       ORDER BY rs.route_id, rs.direction, rs.sequence`
    )
    .all() as unknown as Record<string, unknown>[];

  const stopsByRoute = new Map<number, unknown[]>();
  for (const row of stopRows) {
    const rid = Number(row.route_id);
    const list = stopsByRoute.get(rid) ?? [];
    list.push({
      id: row.id,
      route: rid,
      stop: row.stop_id,
      direction: row.direction,
      sequence: row.sequence,
      stop_detail: {
        id: row.stop_id,
        code: row.code,
        name: row.name,
        lat: row.lat,
        lng: row.lng,
        barangay: row.barangay,
        is_active: Boolean(row.is_active),
        is_sample: Boolean(row.is_sample),
      },
    });
    stopsByRoute.set(rid, list);
  }

  const results = routes.map((r) => ({
    ...r,
    path_coordinates: JSON.parse(String(r.path_coordinates || "[]")),
    is_active: Boolean(r.is_active),
    is_sample: Boolean(r.is_sample),
    stops: stopsByRoute.get(Number(r.id)) ?? [],
  }));

  res.json({ count: results.length, next: null, previous: null, results });
});

router.get("/stops", (_req, res) => {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM stops ORDER BY name").all() as unknown as Record<
    string,
    unknown
  >[];
  const results = rows.map((s) => ({
    ...s,
    is_active: Boolean(s.is_active),
    is_sample: Boolean(s.is_sample),
  }));
  res.json({ count: results.length, next: null, previous: null, results });
});

export const transitRoutes = router;
