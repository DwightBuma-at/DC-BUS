import { Router } from "express";
import { getDb } from "../db/database.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/", requireAuth, (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT t.*, b.number AS bus_number, r.code AS route_code, r.name AS route_name, d.full_name AS driver_name
       FROM trips t
       JOIN buses b ON b.id = t.bus_id
       JOIN routes r ON r.id = t.route_id
       LEFT JOIN drivers d ON d.id = t.driver_id
       ORDER BY t.scheduled_start DESC`
    )
    .all() as unknown as Record<string, unknown>[];

  const results = rows.map((t) => ({
    id: t.id,
    bus: t.bus_id,
    bus_number: t.bus_number,
    route: t.route_id,
    route_code: t.route_code,
    route_name: t.route_name,
    driver: t.driver_id,
    driver_name: t.driver_name ?? null,
    status: t.status,
    scheduled_start: t.scheduled_start,
    started_at: t.started_at,
    ended_at: t.ended_at,
    notes: t.notes,
    is_sample: Boolean(t.is_sample),
  }));

  res.json({ count: results.length, next: null, previous: null, results });
});

export const tripsRoutes = router;
