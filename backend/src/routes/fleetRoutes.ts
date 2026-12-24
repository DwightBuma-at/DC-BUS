import { Router } from "express";
import { z } from "zod";
import { getDb } from "../db/database.js";
import { requireAdminOrDispatcher, requireAuth } from "../middleware/auth.js";

const router = Router();

const busSchema = z.object({
  number: z.string().min(2).max(32),
  plate: z.string().min(2).max(32),
  capacity: z.coerce.number().int().min(10).max(120).default(45),
  status: z.enum(["active", "maintenance", "inactive"]).default("active"),
});

const driverSchema = z.object({
  full_name: z.string().min(2).max(120),
  license_number: z.string().min(2).max(64),
  phone: z.string().max(32).default(""),
  status: z.enum(["active", "on_leave", "inactive"]).default("active"),
});

router.get("/buses", requireAuth, (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT b.*, CASE WHEN d.id IS NOT NULL AND d.is_active = 1 THEN 1 ELSE 0 END AS has_device
       FROM buses b
       LEFT JOIN devices d ON d.bus_id = b.id
       ORDER BY b.number`
    )
    .all() as unknown as Record<string, unknown>[];

  const results = rows.map((r) => ({
    ...r,
    is_sample: Boolean(r.is_sample),
    has_device: Boolean(r.has_device),
  }));
  res.json({ count: results.length, next: null, previous: null, results });
});

router.post("/buses", requireAuth, requireAdminOrDispatcher, (req, res) => {
  const parsed = busSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ detail: "Invalid bus payload.", errors: parsed.error.flatten() });
    return;
  }

  const db = getDb();
  try {
    const info = db
      .prepare(
        `INSERT INTO buses (number, plate, capacity, status) VALUES (?, ?, ?, ?)`
      )
      .run(parsed.data.number, parsed.data.plate, parsed.data.capacity, parsed.data.status);

    const created = db.prepare("SELECT * FROM buses WHERE id = ?").get(Number(info.lastInsertRowid)) as Record<
      string,
      unknown
    >;
    res.status(201).json({ ...created, is_sample: Boolean(created.is_sample), has_device: false });
  } catch {
    res.status(400).json({ detail: "Bus number or plate already exists." });
  }
});

router.get("/drivers", requireAuth, (_req, res) => {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM drivers ORDER BY full_name").all() as unknown as Record<
    string,
    unknown
  >[];
  const results = rows.map((r) => ({ ...r, is_sample: Boolean(r.is_sample) }));
  res.json({ count: results.length, next: null, previous: null, results });
});

router.post("/drivers", requireAuth, requireAdminOrDispatcher, (req, res) => {
  const parsed = driverSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ detail: "Invalid driver payload.", errors: parsed.error.flatten() });
    return;
  }
  const db = getDb();
  try {
    const info = db
      .prepare(
        `INSERT INTO drivers (full_name, license_number, phone, status) VALUES (?, ?, ?, ?)`
      )
      .run(parsed.data.full_name, parsed.data.license_number, parsed.data.phone, parsed.data.status);

    const created = db.prepare("SELECT * FROM drivers WHERE id = ?").get(Number(info.lastInsertRowid)) as Record<
      string,
      unknown
    >;
    res.status(201).json({ ...created, is_sample: Boolean(created.is_sample) });
  } catch {
    res.status(400).json({ detail: "Driver license number already exists." });
  }
});

export const fleetRoutes = router;
