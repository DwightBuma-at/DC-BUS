import cors from "cors";
import express from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.js";
import { authRoutes } from "./routes/authRoutes.js";
import { fleetRoutes } from "./routes/fleetRoutes.js";
import { publicRoutes } from "./routes/publicRoutes.js";
import { ridershipRoutes } from "./routes/ridershipRoutes.js";
import { trackingRoutes } from "./routes/trackingRoutes.js";
import { transitRoutes } from "./routes/transitRoutes.js";
import { tripsRoutes } from "./routes/tripsRoutes.js";

const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "DC Bus Live API",
    version: "1.0.0",
    description: "Public real-time bus tracking API for the Davao City Interim Bus Service.",
  },
  paths: {
    "/api/v1/health/": { get: { summary: "Health check" } },
    "/api/v1/meta/": { get: { summary: "Service hours and demo mode metadata" } },
    "/api/v1/routes/": { get: { summary: "All DC Bus routes with road geometry and stops" } },
    "/api/v1/routes/{code}/": { get: { summary: "Single route details" } },
    "/api/v1/stops/": { get: { summary: "All stops with coordinate_status" } },
    "/api/v1/buses/live/": { get: { summary: "Live bus positions" } },
    "/api/v1/timetable/": { get: { summary: "Estimated trips and arrival times per stop" } },
    "/api/v1/timetable/positions/": { get: { summary: "Where buses should be at ?minute= of the day" } },
    "/api/v1/tracking/locations/": { post: { summary: "Ingest GPS location (X-Device-Key)" } },
  },
};

export function createApp() {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: env.corsAllowedOrigins,
      credentials: true,
    })
  );
  app.use(express.json());

  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.get("/api/v1/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "dc-bus-live-express",
      demo_mode: env.demoMode,
      timestamp: new Date().toISOString(),
    });
  });

  app.use("/api/v1", publicRoutes);
  app.use("/api/v1/auth", authRoutes);
  app.use("/api/v1/fleet", fleetRoutes);
  app.use("/api/v1/transit", transitRoutes);
  app.use("/api/v1/trips", tripsRoutes);
  app.use("/api/v1/ridership", ridershipRoutes);
  app.use("/api/v1/tracking", trackingRoutes);

  return app;
}
