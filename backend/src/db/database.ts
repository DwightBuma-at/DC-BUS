import { DatabaseSync } from "node:sqlite";
import { env } from "../config/env.js";

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    dbInstance = new DatabaseSync(env.sqlitePath);
    dbInstance.exec("PRAGMA journal_mode = WAL;");
    dbInstance.exec("PRAGMA foreign_keys = ON;");
    createSchema(dbInstance);
  }
  return dbInstance;
}

export function initDbWithPath(dbPath: string): DatabaseSync {
  if (dbInstance) {
    dbInstance.close();
  }
  dbInstance = new DatabaseSync(dbPath);
  dbInstance.exec("PRAGMA foreign_keys = ON;");
  createSchema(dbInstance);
  return dbInstance;
}

function createSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      first_name TEXT NOT NULL DEFAULT '',
      last_name TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'driver' CHECK (role IN ('admin', 'dispatcher', 'driver')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS buses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      number TEXT UNIQUE NOT NULL,
      plate TEXT UNIQUE NOT NULL,
      capacity INTEGER NOT NULL DEFAULT 45,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'maintenance', 'inactive')),
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS drivers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
      full_name TEXT NOT NULL,
      license_number TEXT UNIQUE NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'on_leave', 'inactive')),
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS devices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bus_id INTEGER UNIQUE NOT NULL REFERENCES buses(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      key_prefix TEXT NOT NULL DEFAULT '',
      key_hash TEXT UNIQUE NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      last_seen_at TEXT,
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS routes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      service_hours TEXT NOT NULL DEFAULT 'Mon-Sat, 6:00-10:00 AM & 4:00-9:00 PM',
      color TEXT NOT NULL DEFAULT '#0B5FD7',
      path_coordinates TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS stops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      barangay TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS route_stops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      route_id INTEGER NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
      stop_id INTEGER NOT NULL REFERENCES stops(id) ON DELETE CASCADE,
      direction TEXT NOT NULL DEFAULT 'inbound' CHECK (direction IN ('inbound', 'outbound')),
      sequence INTEGER NOT NULL,
      UNIQUE(route_id, direction, sequence)
    );

    CREATE TABLE IF NOT EXISTS trips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bus_id INTEGER NOT NULL REFERENCES buses(id) ON DELETE CASCADE,
      route_id INTEGER NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
      driver_id INTEGER REFERENCES drivers(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
      scheduled_start TEXT NOT NULL,
      started_at TEXT,
      ended_at TEXT,
      notes TEXT NOT NULL DEFAULT '',
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bus_locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bus_id INTEGER NOT NULL REFERENCES buses(id) ON DELETE CASCADE,
      route_id INTEGER REFERENCES routes(id) ON DELETE SET NULL,
      direction TEXT NOT NULL DEFAULT 'AM',
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      speed_kph REAL NOT NULL DEFAULT 0,
      heading REAL NOT NULL DEFAULT 0,
      recorded_at TEXT NOT NULL,
      received_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_busloc_bus_recorded ON bus_locations (bus_id, recorded_at);
    CREATE INDEX IF NOT EXISTS idx_busloc_recorded_at ON bus_locations (recorded_at);

    CREATE TABLE IF NOT EXISTS bus_latest_positions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bus_id INTEGER UNIQUE NOT NULL REFERENCES buses(id) ON DELETE CASCADE,
      route_id INTEGER REFERENCES routes(id) ON DELETE SET NULL,
      direction TEXT NOT NULL DEFAULT 'AM',
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      speed_kph REAL NOT NULL DEFAULT 0,
      heading REAL NOT NULL DEFAULT 0,
      recorded_at TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ridership_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      route_id INTEGER NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
      stop_id INTEGER NOT NULL REFERENCES stops(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      hour INTEGER NOT NULL CHECK (hour >= 0 AND hour <= 23),
      boardings INTEGER NOT NULL DEFAULT 0,
      alightings INTEGER NOT NULL DEFAULT 0,
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(route_id, stop_id, date, hour)
    );
  `);

  // Safe migration for existing SQLite files missing `direction` column
  try {
    db.exec("ALTER TABLE bus_locations ADD COLUMN direction TEXT NOT NULL DEFAULT 'AM';");
  } catch {
    // Column already exists
  }
  try {
    db.exec("ALTER TABLE bus_latest_positions ADD COLUMN direction TEXT NOT NULL DEFAULT 'AM';");
  } catch {
    // Column already exists
  }
}
