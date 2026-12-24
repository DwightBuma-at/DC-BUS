import { pointAt, type MeasuredLine } from "@/utils/geo";

const CRUISE_MPS = 36 / 3.6;
const CORNER_MPS = 13 / 3.6;
const ACCELERATION = 1.3;
const BRAKING = 1.6;
const DWELL_S = 3;

/** Drives a route by itself: slows for corners, waits at every stop. */
export class TourDrive {
  km: number;
  private speed = 0;
  private waiting = 0;
  private nextStop: number;

  constructor(
    private readonly line: MeasuredLine,
    private readonly stopKm: number[],
    startKm: number
  ) {
    this.km = startKm;
    this.nextStop = this.upcoming(startKm);
  }

  get speedKph() {
    return this.speed * 3.6;
  }

  get finished() {
    return this.km >= this.line.total - 0.001;
  }

  advance(dt: number) {
    if (this.finished) {
      this.speed = 0;
      return;
    }
    if (this.waiting > 0) {
      this.waiting -= dt;
      return;
    }
    const toStop = Math.max(0, ((this.stopKm[this.nextStop] ?? this.line.total) - this.km) * 1000);
    const allowed = Math.min(this.cornerLimit(), Math.sqrt(2 * BRAKING * toStop) + 0.4);
    this.speed = this.speed < allowed ? Math.min(allowed, this.speed + ACCELERATION * dt) : Math.max(allowed, this.speed - 3 * dt);
    this.km = Math.min(this.line.total, this.km + (Math.min(this.speed * dt, toStop + 0.01) / 1000));
    if (toStop < 0.5) {
      this.speed = 0;
      this.waiting = DWELL_S;
      this.nextStop++;
    }
  }

  private upcoming(km: number) {
    const i = this.stopKm.findIndex((stop) => stop > km + 0.005);
    return i === -1 ? this.stopKm.length : i;
  }

  /** Speed that still allows braking for the sharpest bend in the next 40 m. */
  private cornerLimit(): number {
    let limit = CRUISE_MPS;
    for (let ahead = 0; ahead <= 40; ahead += 8) {
      const bend = this.bendAt(this.km + ahead / 1000);
      const corner = CRUISE_MPS + (CORNER_MPS - CRUISE_MPS) * Math.min(1, bend / 60);
      limit = Math.min(limit, Math.sqrt(corner * corner + 2 * BRAKING * ahead));
    }
    return limit;
  }

  private bendAt(km: number): number {
    const [a, b, c] = [km - 0.008, km, km + 0.008].map((at) => pointAt(this.line, at));
    const first = Math.atan2(b[0] - a[0], b[1] - a[1]);
    const second = Math.atan2(c[0] - b[0], c[1] - b[1]);
    const degrees = Math.abs(((second - first) * 180) / Math.PI);
    return Math.min(degrees, 360 - degrees);
  }
}
