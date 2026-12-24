import { Router } from "express";
import { env } from "../config/env.js";
import { getManilaServiceStatus } from "../services/serviceHours.js";
import { positionsAt, SERVICE_WINDOWS, tripsFor } from "../services/timetable.js";
import { getPublicSnapshot } from "../services/trackingService.js";
import {
  loadDavaoBoundary,
  loadRouteGeometry,
  loadRoutesFile,
  loadStopsData,
} from "../services/transitData.js";

const router = Router();

router.get("/meta", (_req, res) => {
  const routesFile = loadRoutesFile();
  const service = getManilaServiceStatus();
  res.json({
    demo_mode: env.demoMode,
    ...service,
    data_updated_at: routesFile.updated_at,
  });
});

router.get("/boundary", (_req, res) => {
  const boundary = loadDavaoBoundary();
  if (!boundary) {
    res.status(404).json({ detail: "Davao City boundary GeoJSON not found." });
    return;
  }
  res.json(boundary);
});

router.get("/routes", (_req, res) => {
  const routesFile = loadRoutesFile();
  const stops = loadStopsData();
  const stopMap = new Map(stops.map((s) => [s.code, s]));
  const liveBuses = getPublicSnapshot();

  const liveCountByRoute = new Map<string, number>();
  for (const b of liveBuses) {
    if (b.route_code && b.status !== "offline") {
      liveCountByRoute.set(b.route_code, (liveCountByRoute.get(b.route_code) ?? 0) + 1);
    }
  }

  const results = routesFile.routes.map((r) => ({
    ...r,
    live_bus_count: liveCountByRoute.get(r.code) ?? 0,
    am_stop_details: r.am_stops.map((sc) => stopMap.get(sc)).filter(Boolean),
    pm_stop_details: r.pm_stops.map((sc) => stopMap.get(sc)).filter(Boolean),
    am_geometry: loadRouteGeometry(r.code, "AM"),
    pm_geometry: loadRouteGeometry(r.code, "PM"),
  }));

  res.json({ count: results.length, updated_at: routesFile.updated_at, results });
});

router.get("/routes/:code", (req, res) => {
  const code = req.params.code.toUpperCase();
  const routesFile = loadRoutesFile();
  const route = routesFile.routes.find((r) => r.code.toUpperCase() === code);
  if (!route) {
    res.status(404).json({ detail: `Route ${code} not found.` });
    return;
  }
  const stops = loadStopsData();
  const stopMap = new Map(stops.map((s) => [s.code, s]));
  const liveBuses = getPublicSnapshot(code);

  res.json({
    ...route,
    live_bus_count: liveBuses.filter((b) => b.status !== "offline").length,
    am_stop_details: route.am_stops.map((sc) => stopMap.get(sc)).filter(Boolean),
    pm_stop_details: route.pm_stops.map((sc) => stopMap.get(sc)).filter(Boolean),
    am_geometry: loadRouteGeometry(route.code, "AM"),
    pm_geometry: loadRouteGeometry(route.code, "PM"),
  });
});

router.get("/stops", (_req, res) => {
  const stops = loadStopsData();
  res.json({ count: stops.length, results: stops });
});

router.get("/buses/live", (req, res) => {
  const routeCode = typeof req.query.route_code === "string" ? req.query.route_code : undefined;
  const buses = getPublicSnapshot(routeCode);
  res.json({ count: buses.length, demo_mode: env.demoMode, results: buses });
});

/** Estimated trips for both services. See data/timetable.json. */
router.get("/timetable", (_req, res) => {
  res.json({ estimated: true, windows: SERVICE_WINDOWS, results: [...tripsFor("AM"), ...tripsFor("PM")] });
});

/** Where the timetable puts every bus at a minute of the day, so riders can preview a service before it starts. */
router.get("/timetable/positions", (req, res) => {
  const minute = Number(req.query.minute);
  if (req.query.minute === undefined || !Number.isFinite(minute) || minute < 0 || minute >= 1440) {
    res.status(400).json({ detail: "minute must be a number from 0 to 1439." });
    return;
  }
  const recordedAt = new Date().toISOString();
  const results = positionsAt(minute).map((pos) => ({
    ...pos,
    // Preview buses are not real rows. Number them from the name so ids stay stable between calls.
    bus_id: Number(pos.bus_number.replace(/\D/g, "")),
    recorded_at: recordedAt,
    status: "live",
    is_demo: true,
  }));
  res.json({ count: results.length, results });
});

export const publicRoutes = router;
