import { getTimetablePositions, serviceStatus } from "@/services/scheduleService";
import { manilaMinuteOfDay } from "@/utils/time";
import type { TrackingSocketCallbacks } from "@/websocket/client";

const TICK_MS = 2000;

/** Stands in for the tracking socket where there is no backend: reports each bus by the timetable. */
export class ScheduleFeed {
  private timer: number | null = null;
  private disposed = false;

  constructor(private readonly callbacks: TrackingSocketCallbacks) {}

  connect(): void {
    void this.tick();
    this.timer = window.setInterval(() => void this.tick(), TICK_MS);
  }

  private async tick(): Promise<void> {
    try {
      const buses = serviceStatus().in_service ? await getTimetablePositions(manilaMinuteOfDay()) : [];
      if (this.disposed) return;
      this.callbacks.onStatusChange("connected");
      this.callbacks.onMessage({ type: "tracking.snapshot", buses });
    } catch {
      if (!this.disposed) this.callbacks.onStatusChange("reconnecting");
    }
  }

  dispose(): void {
    this.disposed = true;
    if (this.timer !== null) window.clearInterval(this.timer);
  }
}
