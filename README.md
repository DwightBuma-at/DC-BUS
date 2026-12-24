# DC Bus — Davao City Interim Bus Service

Real-time bus tracking and fleet management monorepo for the Davao City Interim Bus Service, built with **React + TypeScript + Vite** (frontend) and **Express.js + TypeScript + WebSockets (`ws`) + SQLite (`node:sqlite`)** (backend).

## Quick Start

### Prerequisites
- **Node.js** 22.5+ (recommended Node 24) and **npm**

### 1. First-time Setup
```bash
npm run setup
```
This installs root, backend, and frontend dependencies, copies `.env.example` to `.env` if missing, initializes the SQLite database, and seeds repeatable sample Davao City routes, stops, buses (`DEMO-01`..`DEMO-10`), drivers, trips, and ridership.

### 2. Run the App + Live Bus Simulator
```bash
npm run dev:sim
```
- **Frontend**: http://localhost:5173
- **Backend API**: http://127.0.0.1:8000/api/v1/health/
- **API Docs (Swagger)**: http://127.0.0.1:8000/api/docs/
- **WebSockets**: `ws://127.0.0.1:8000/ws/tracking/` and `ws://127.0.0.1:8000/ws/tracking/routes/<route_code>/`

### Default Sample Accounts
| Role | Username | Password |
| :--- | :--- | :--- |
| Admin | `admin` | `admin123` |
| Dispatcher | `dispatcher` | `dispatcher123` |
| Driver | `driver` | `driver123` |

> **Note:** These accounts are for local use only; change them before putting the backend online. Routes and stops come from the DC Bus dataset, with stops placed at their landmarks. Buses on the map follow the schedule, not GPS, and seeded drivers, trips and ridership are sample records.

---

## Root Scripts

| Command | Description |
| :--- | :--- |
| `npm run setup` | Full idempotent setup (npm installs, `.env`, SQLite schema, seed) |
| `npm run dev` | Start Express (8000) and Vite (5173) with coloured logs |
| `npm run dev:sim` | Same as `dev`, plus the HTTP bus telemetry simulator |
| `npm run simulate` | Run the bus simulator standalone |
| `npm run seed` | Re-run repeatable sample data seeding |
| `npm run prune` | Delete `bus_locations` history older than `LOCATION_RETENTION_DAYS` |
| `npm run test` | Run backend Vitest suite |
| `npm run lint` | Run frontend ESLint checks |
| `npm run build` | Type-check and build both backend and frontend |

---

## Bus schedule

Trip times are **estimates**: the city publishes service hours, not a timetable per route. Edit `backend/data/timetable.json` to change which buses run each route, how many trips they make and their speed.

To try the live map at any hour, run the simulator with a pretend time (stop the one started by `npm run dev` first):

```bash
npm --prefix backend run simulate -- --at=17:00
```

## Hosting on Vercel

The public site can be hosted without the backend: routes, stops and the timetable ship as files, and buses are placed by the clock in the browser.

1. Import this repository in Vercel and leave **Root Directory** at `./`. The root `vercel.json` publishes only the `frontend` service; no environment variables are needed.
2. After changing anything in `backend/data`, run `npm run export-site` and commit `frontend/public/data`.

Staff logins, GPS tracking and the database need the backend, which needs a host that keeps a server running.

## Environment Variables

### `backend/.env`
- `PORT` — Server port (default `8000`)
- `NODE_ENV` — `development` or `production`
- `JWT_SECRET` — Required in production (backend refuses to start without it in prod)
- `CORS_ALLOWED_ORIGINS` — Comma-separated frontend origins
- `SQLITE_PATH` — Path to SQLite database file (default `./dcbus.sqlite`)
- `BUS_STALE_SECONDS` — Seconds before a bus is marked `stale` (default `60`)
- `BUS_OFFLINE_SECONDS` — Seconds before a bus is marked `offline` (default `300`)
- `LOCATION_RETENTION_DAYS` — Days of location history to retain (default `30`)

### `frontend/.env`
- `VITE_API_BASE_URL` — Optional override (leave empty in dev to use Vite's `/api` proxy)
- `VITE_WS_BASE_URL` — Optional override (leave empty in dev to use Vite's `/ws` proxy)
