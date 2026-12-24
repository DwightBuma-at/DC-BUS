import { Router } from "express";
import { getDb } from "../db/database.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/summary", requireAuth, (_req, res) => {
  const db = getDb();
  const totals = db
    .prepare(
      `SELECT COALESCE(SUM(boardings), 0) AS total_boardings,
              COALESCE(SUM(alightings), 0) AS total_alightings,
              MAX(is_sample) AS has_sample
       FROM ridership_records`
    )
    .get() as unknown as { total_boardings: number; total_alightings: number; has_sample: number };

  const byRoute = db
    .prepare(
      `SELECT r.code AS route_code, r.name AS route_name,
              SUM(rr.boardings) AS boardings, SUM(rr.alightings) AS alightings
       FROM ridership_records rr
       JOIN routes r ON r.id = rr.route_id
       GROUP BY r.code, r.name
       ORDER BY r.code`
    )
    .all();

  const byHour = db
    .prepare(
      `SELECT hour, SUM(boardings) AS boardings, SUM(alightings) AS alightings
       FROM ridership_records
       GROUP BY hour
       ORDER BY hour`
    )
    .all();

  res.json({
    total_boardings: totals.total_boardings,
    total_alightings: totals.total_alightings,
    by_route: byRoute,
    by_hour: byHour,
    is_sample: Boolean(totals.has_sample),
  });
});

router.get("/", requireAuth, (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT rr.*, r.code AS route_code, r.name AS route_name, s.name AS stop_name
       FROM ridership_records rr
       JOIN routes r ON r.id = rr.route_id
       JOIN stops s ON s.id = rr.stop_id
       ORDER BY rr.date DESC, rr.hour ASC
       LIMIT 100`
    )
    .all() as unknown as Record<string, unknown>[];

  const results = rows.map((r) => ({
    id: r.id,
    route: r.route_id,
    route_code: r.route_code,
    route_name: r.route_name,
    stop: r.stop_id,
    stop_name: r.stop_name,
    date: r.date,
    hour: r.hour,
    boardings: r.boardings,
    alightings: r.alightings,
    is_sample: Boolean(r.is_sample),
  }));

  res.json({ count: results.length, next: null, previous: null, results });
});

export const ridershipRoutes = router;
