import http from "node:http";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { getDb } from "./db/database.js";
import { getPublicSnapshot } from "./services/trackingService.js";
import { trackingHub } from "./ws/trackingHub.js";

// Initialize database schema on startup
getDb();

const app = createApp();
const server = http.createServer(app);

trackingHub.attach(server, getPublicSnapshot);

server.listen(env.port, "0.0.0.0", () => {
  console.log(`[DC Bus Express] HTTP & WebSocket server listening on http://127.0.0.1:${env.port}`);
});
