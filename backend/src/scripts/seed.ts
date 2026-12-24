import bcrypt from "bcryptjs";
import { getDb } from "../db/database.js";
import { hashDeviceKey } from "../middleware/auth.js";
import { fleet } from "../services/timetable.js";
import { loadRoutesFile } from "../services/transitData.js";

export function seedDemoData(): void {
  const db = getDb();

  // 1. Default users (for admin/internal endpoints)
  const users: [string, string, string, string][] = [
    ["admin", "admin@dcbus.local", "admin123", "admin"],
    ["dispatcher", "dispatcher@dcbus.local", "dispatcher123", "dispatcher"],
    ["driver", "driver@dcbus.local", "driver123", "driver"],
  ];
  for (const [username, email, password, role] of users) {
    const hash = bcrypt.hashSync(password, 10);
    db.prepare(
      `INSERT INTO users (username, email, password_hash, role)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(username) DO NOTHING`
    ).run(username, email, hash, role);
  }

  // 2. Sync routes from backend/data/routes.json into SQLite
  const routesFile = loadRoutesFile();
  for (const r of routesFile.routes) {
    const parts = r.name.split(" - ");
    const origin = parts[0] ?? r.name;
    const destination = parts[1] ?? r.name;
    db.prepare(
      `INSERT INTO routes (code, name, origin, destination, service_hours, color, is_active, is_sample)
       VALUES (?, ?, ?, ?, ?, '#0B5FD7', 1, 1)
       ON CONFLICT(code) DO UPDATE SET name = excluded.name, origin = excluded.origin, destination = excluded.destination`
    ).run(r.code, r.name, origin, destination, r.service_hours);
  }

  // 3. Seed the demo buses and their GPS devices. Positions come from the simulator, on schedule.
  fleet().forEach((assign, idx) => {
    const suffix = String(idx + 1).padStart(2, "0");
    const plate = `DVO-${1001 + idx}`;
    db.prepare(
      `INSERT INTO buses (number, plate, capacity, status, is_sample)
       VALUES (?, ?, 45, 'active', 1)
       ON CONFLICT(number) DO NOTHING`
    ).run(assign.busNumber, plate);
    const busRow = db
      .prepare("SELECT id FROM buses WHERE number = ?")
      .get(assign.busNumber) as unknown as { id: number };

    const rawKey = `dcbus-demo-key-${suffix}`;
    db.prepare(
      `INSERT INTO devices (bus_id, label, key_prefix, key_hash, is_active, is_sample)
       VALUES (?, ?, ?, ?, 1, 1)
       ON CONFLICT(bus_id) DO UPDATE SET key_hash = excluded.key_hash, key_prefix = excluded.key_prefix`
    ).run(busRow.id, `GPS-${assign.busNumber}`, rawKey.slice(0, 8), hashDeviceKey(rawKey));
  });

  console.log(`[DC Bus] Seeded ${fleet().length} demo buses and ${routesFile.routes.length} Davao City routes.`);
}

if (process.argv[1]?.endsWith("seed.ts")) {
  seedDemoData();
}
