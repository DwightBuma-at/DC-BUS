import { env } from "../config/env.js";
import { getDb } from "../db/database.js";
import { getManilaServiceStatus, manilaMinuteOfDay } from "../services/serviceHours.js";
import { fleet, positionsAt } from "../services/timetable.js";

const baseUrl = process.env.SIM_BASE_URL || `http://127.0.0.1:${env.port}`;
const INTERVAL_MS = 2000;
const waitForServer = process.argv.includes("--wait-for-server");

/** `--at=17:30` runs the timetable as if it were that time now. For demos outside service hours. */
function startMinute(): number | null {
  const match = process.argv.find((a) => a.startsWith("--at="))?.match(/^--at=(\d{1,2}):(\d{2})$/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

async function waitUntilHealthy() {
  for (let i = 0; i < 60; i++) {
    try {
      const resp = await fetch(`${baseUrl}/api/v1/health/`);
      if (resp.ok) {
        console.log("[DC Bus Simulator] Backend is healthy.");
        return;
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

async function main() {
  if (!env.demoMode) {
    console.log("[DC Bus Simulator] DEMO_MODE=false; simulator will not run.");
    return;
  }

  if (waitForServer) {
    console.log(`[DC Bus Simulator] Waiting for ${baseUrl}/api/v1/health/...`);
    await waitUntilHealthy();
  }

  const db = getDb();
  const devices = new Map<string, { busId: number; key: string }>();
  fleet().forEach(({ busNumber }, idx) => {
    const row = db.prepare("SELECT id FROM buses WHERE number = ?").get(busNumber) as unknown as
      | { id: number }
      | undefined;
    if (row) devices.set(busNumber, { busId: row.id, key: `dcbus-demo-key-${String(idx + 1).padStart(2, "0")}` });
  });

  const pretendFrom = startMinute();
  const startedAt = Date.now();
  console.log(`[DC Bus Simulator] ${devices.size} demo buses follow the timetable, reporting every 2s.`);

  const tick = async () => {
    if (pretendFrom === null && !getManilaServiceStatus().in_service) return;
    const minute = pretendFrom === null ? manilaMinuteOfDay() : pretendFrom + (Date.now() - startedAt) / 60_000;
    const recordedAt = new Date().toISOString();

    await Promise.all(
      positionsAt(minute).map(async (pos) => {
        const device = devices.get(pos.bus_number);
        if (!device) return;
        const { bus_number, ...report } = pos;
        try {
          await fetch(`${baseUrl}/api/v1/tracking/locations/`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Device-Key": device.key },
            body: JSON.stringify({ bus_id: device.busId, ...report, recorded_at: recordedAt }),
          });
        } catch (err) {
          console.error(`[DC Bus Simulator] Error posting ${bus_number}:`, (err as Error).message);
        }
      })
    );
  };

  await tick();
  setInterval(() => void tick(), INTERVAL_MS);
}

void main();
