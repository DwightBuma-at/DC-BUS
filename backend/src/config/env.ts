import dotenv from "dotenv";

dotenv.config();

const nodeEnv = process.env.NODE_ENV || "development";
const isProd = nodeEnv === "production";
const jwtSecret = process.env.JWT_SECRET || (isProd ? "" : "dev-insecure-change-me-in-production");

if (isProd && !jwtSecret) {
  throw new Error("JWT_SECRET environment variable is required in production.");
}

export const env = {
  nodeEnv,
  isProd,
  demoMode: (process.env.DEMO_MODE ?? "true").toLowerCase() === "true",
  port: Number(process.env.PORT || 8000),
  jwtSecret,
  corsAllowedOrigins: (
    process.env.CORS_ALLOWED_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173"
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  sqlitePath: process.env.SQLITE_PATH || "./dcbus.sqlite",
  busStaleSeconds: Number(process.env.BUS_STALE_SECONDS || 60),
  busOfflineSeconds: Number(process.env.BUS_OFFLINE_SECONDS || 300),
  locationRetentionDays: Number(process.env.LOCATION_RETENTION_DAYS || 30),
};
