import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { authenticateDevice, getPublicSnapshot, ingestLocation } from "../services/trackingService.js";

const router = Router();

const ingestLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
});

const ingestSchema = z.object({
  bus: z.number().int().optional(),
  bus_id: z.number().int().optional(),
  route_code: z.string().max(16).nullable().optional(),
  direction: z.enum(["AM", "PM"]).optional(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  speed: z.number().min(0).max(160).optional(),
  speed_kph: z.number().min(0).max(160).optional(),
  heading: z.number().min(0).max(360).default(0),
  recorded_at: z.string().datetime({ offset: true }),
});

router.post("/locations", ingestLimiter, (req, res) => {
  const rawKey = req.header("X-Device-Key") || "";
  const device = authenticateDevice(rawKey);
  if (!device) {
    res.status(401).json({ detail: "Invalid or missing X-Device-Key." });
    return;
  }

  const parsed = ingestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ detail: "Invalid location payload.", errors: parsed.error.flatten() });
    return;
  }

  const data = parsed.data;
  const recordedMs = Date.parse(data.recorded_at);
  if (recordedMs > Date.now() + 5 * 60 * 1000) {
    res.status(400).json({ detail: "recorded_at cannot be more than 5 minutes in the future." });
    return;
  }

  const requestedBusId = data.bus_id ?? data.bus;
  if (requestedBusId !== undefined && requestedBusId !== device.bus_id) {
    res.status(403).json({ detail: "Device key is not authorized for this bus." });
    return;
  }

  const result = ingestLocation({
    device,
    lat: data.lat,
    lng: data.lng,
    speedKph: data.speed_kph ?? data.speed ?? 0,
    heading: data.heading,
    recordedAt: data.recorded_at,
    routeCode: data.route_code ?? null,
    direction: data.direction ?? "AM",
  });

  res.status(201).json(result);
});

router.get("/latest", (req, res) => {
  const routeCode = typeof req.query.route_code === "string" ? req.query.route_code : undefined;
  const positions = getPublicSnapshot(routeCode);
  res.json({ count: positions.length, results: positions });
});

export const trackingRoutes = router;
