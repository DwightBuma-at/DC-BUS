import { env } from "../config/env.js";
import { getDb } from "../db/database.js";

const daysArg = process.argv[2] ? Number(process.argv[2]) : env.locationRetentionDays;
const cutoff = new Date(Date.now() - daysArg * 24 * 60 * 60 * 1000).toISOString();

const db = getDb();
const result = db.prepare("DELETE FROM bus_locations WHERE recorded_at < ?").run(cutoff);
console.log(`[DC Bus] Deleted ${result.changes} location record(s) older than ${daysArg} day(s).`);
