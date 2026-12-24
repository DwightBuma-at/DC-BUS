import http from "node:http";
import type { AddressInfo } from "node:net";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { createApp } from "../app.js";
import { getDb, initDbWithPath } from "../db/database.js";
import { seedDemoData } from "../scripts/seed.js";
import { getPublicSnapshot } from "../services/trackingService.js";
import { trackingHub } from "../ws/trackingHub.js";

let server: http.Server;
let baseUrl: string;
let wsUrl: string;

beforeAll(async () => {
  initDbWithPath(":memory:");
  seedDemoData();
  const app = createApp();
  server = http.createServer(app);
  trackingHub.attach(server, getPublicSnapshot);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  baseUrl = `http://127.0.0.1:${port}`;
  wsUrl = `ws://127.0.0.1:${port}/ws/tracking/`;
});

afterAll(async () => {
  trackingHub.close();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("DC Bus Express API & WebSockets", () => {
  it("supports JWT login, /me, refresh, and rejects invalid credentials", async () => {
    const bad = await request(baseUrl)
      .post("/api/v1/auth/login/")
      .send({ username: "admin", password: "wrong" });
    expect(bad.status).toBe(401);

    const login = await request(baseUrl)
      .post("/api/v1/auth/login/")
      .send({ username: "admin", password: "admin123" });
    expect(login.status).toBe(200);
    expect(login.body.access).toBeTruthy();
    expect(login.body.user.role).toBe("admin");

    const me = await request(baseUrl)
      .get("/api/v1/auth/me/")
      .set("Authorization", `Bearer ${login.body.access}`);
    expect(me.status).toBe(200);
    expect(me.body.username).toBe("admin");

    const refreshed = await request(baseUrl)
      .post("/api/v1/auth/refresh/")
      .send({ refresh: login.body.refresh });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.access).toBeTruthy();
  });

  it("enforces role permissions on fleet endpoints", async () => {
    const unauth = await request(baseUrl).get("/api/v1/fleet/buses/");
    expect(unauth.status).toBe(401);

    const driverLogin = await request(baseUrl)
      .post("/api/v1/auth/login/")
      .send({ username: "driver", password: "driver123" });
    const driverToken = driverLogin.body.access as string;

    const driverRead = await request(baseUrl)
      .get("/api/v1/fleet/buses/")
      .set("Authorization", `Bearer ${driverToken}`);
    expect(driverRead.status).toBe(200);

    const driverCreate = await request(baseUrl)
      .post("/api/v1/fleet/buses/")
      .set("Authorization", `Bearer ${driverToken}`)
      .send({ number: "TEST-01", plate: "DVO-9991", capacity: 45, status: "active" });
    expect(driverCreate.status).toBe(403);

    const dispatcherLogin = await request(baseUrl)
      .post("/api/v1/auth/login/")
      .send({ username: "dispatcher", password: "dispatcher123" });
    const dispatcherToken = dispatcherLogin.body.access as string;

    const dispatcherCreate = await request(baseUrl)
      .post("/api/v1/fleet/buses/")
      .set("Authorization", `Bearer ${dispatcherToken}`)
      .send({ number: "TEST-01", plate: "DVO-9991", capacity: 45, status: "active" });
    expect(dispatcherCreate.status).toBe(201);
    expect(dispatcherCreate.body.number).toBe("TEST-01");
  });

  it("rejects missing/invalid device keys and bus_id mismatch", async () => {
    const nowIso = new Date().toISOString();

    const missing = await request(baseUrl)
      .post("/api/v1/tracking/locations/")
      .send({ lat: 7.07, lng: 125.61, speed_kph: 20, heading: 90, recorded_at: nowIso });
    expect(missing.status).toBe(401);

    const invalid = await request(baseUrl)
      .post("/api/v1/tracking/locations/")
      .set("X-Device-Key", "wrong-key")
      .send({ lat: 7.07, lng: 125.61, speed_kph: 20, heading: 90, recorded_at: nowIso });
    expect(invalid.status).toBe(401);

    const mismatch = await request(baseUrl)
      .post("/api/v1/tracking/locations/")
      .set("X-Device-Key", "dcbus-demo-key-01")
      .send({ bus_id: 99999, lat: 7.07, lng: 125.61, speed_kph: 20, heading: 90, recorded_at: nowIso });
    expect(mismatch.status).toBe(403);
  });

  it("does not allow older timestamps to overwrite newer latest position", async () => {
    const newerIso = new Date(Date.now() + 1000).toISOString();
    const olderIso = new Date(Date.now() - 120_000).toISOString();

    const r1 = await request(baseUrl)
      .post("/api/v1/tracking/locations/")
      .set("X-Device-Key", "dcbus-demo-key-02")
      .send({ route_code: "R103", lat: 7.0811, lng: 125.6211, speed_kph: 30, heading: 120, recorded_at: newerIso });
    expect(r1.status).toBe(201);
    expect(r1.body.updated_latest).toBe(true);

    const r2 = await request(baseUrl)
      .post("/api/v1/tracking/locations/")
      .set("X-Device-Key", "dcbus-demo-key-02")
      .send({ route_code: "R103", lat: 7.0511, lng: 125.5511, speed_kph: 15, heading: 45, recorded_at: olderIso });
    expect(r2.status).toBe(201);
    expect(r2.body.updated_latest).toBe(false);

    const db = getDb();
    const latest = db
      .prepare(
        `SELECT p.lat, p.lng FROM bus_latest_positions p
         JOIN buses b ON b.id = p.bus_id WHERE b.number = 'DEMO-02'`
      )
      .get() as unknown as { lat: number; lng: number };
    expect(latest.lat).toBeCloseTo(7.0811, 4);
    expect(latest.lng).toBeCloseTo(125.6211, 4);
  });

  it("sends initial snapshot and broadcasts bus.location over WebSocket", async () => {
    const ws = new WebSocket(wsUrl);
    const queue: Record<string, unknown>[] = [];
    let waiter: ((msg: Record<string, unknown>) => void) | null = null;

    ws.on("message", (data) => {
      const parsed = JSON.parse(data.toString()) as Record<string, unknown>;
      if (waiter) {
        const resolve = waiter;
        waiter = null;
        resolve(parsed);
      } else {
        queue.push(parsed);
      }
    });

    const nextMessage = () =>
      queue.length > 0
        ? Promise.resolve(queue.shift()!)
        : new Promise<Record<string, unknown>>((resolve) => {
            waiter = resolve;
          });

    await new Promise<void>((resolve, reject) => {
      ws.on("open", () => resolve());
      ws.on("error", reject);
    });

    const snapshot = await nextMessage();
    expect(snapshot.type).toBe("tracking.snapshot");
    expect(Array.isArray(snapshot.buses)).toBe(true);

    const updatePromise = nextMessage();
    const ingestResp = await request(baseUrl)
      .post("/api/v1/tracking/locations/")
      .set("X-Device-Key", "dcbus-demo-key-03")
      .send({
        route_code: "R402",
        lat: 7.0912,
        lng: 125.5123,
        speed_kph: 26.5,
        heading: 85,
        recorded_at: new Date(Date.now() + 2000).toISOString(),
      });
    expect(ingestResp.status).toBe(201);

    const broadcast = await updatePromise;
    expect(broadcast.type).toBe("bus.location");
    expect(broadcast.route_code).toBe("R402");
    expect(broadcast.lat).toBeCloseTo(7.0912, 4);
    expect(broadcast).not.toHaveProperty("driver");

    ws.close();
  });
});
