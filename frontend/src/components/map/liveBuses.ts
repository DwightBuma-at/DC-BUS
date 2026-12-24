import L from "leaflet";
import type { LiveBus } from "@/types/live";

/** Positions arrive every 2 s; gliding slightly longer hides network jitter. */
const GLIDE_MS = 2200;
/** Further than a bus can drive between reports (about 550 m), so place it instead of gliding. */
const JUMP_DEGREES = 0.005;

interface Pose {
  lat: number;
  lng: number;
}

interface Entry {
  marker: L.Marker;
  bus: LiveBus;
  from: Pose;
  to: Pose;
  now: Pose;
  startedAt: number;
}

/** The bus number riders see, without the fleet prefix. Also used in links. */
export function shortBusNumber(busNumber: string): string {
  return busNumber.replace(/^\D+/, "") || busNumber;
}

export function busLabel(busNumber: string): string {
  return `Bus ${shortBusNumber(busNumber)}`;
}

/** One marker per bus, all gliding from a single animation frame loop. */
export class LiveBuses {
  private entries = new Map<number, Entry>();
  private frame: number | null = null;
  private zooming = false;

  constructor(
    private readonly map: L.Map,
    private readonly onSelect: (bus: LiveBus) => void
  ) {
    // Leaflet animates markers itself while zooming, so stay out of its way.
    map.on("zoomstart", () => (this.zooming = true));
    map.on("zoomend", () => (this.zooming = false));
  }

  update(buses: LiveBus[], selectedId: number | null, activeRoute: string | null, reducedMotion: boolean) {
    const ids = new Set(buses.map((b) => b.bus_id));
    for (const [id, entry] of this.entries) {
      if (!ids.has(id)) {
        entry.marker.remove();
        this.entries.delete(id);
      }
    }
    for (const bus of buses) {
      const entry = this.entries.get(bus.bus_id) ?? this.create(bus);
      const moved = bus.recorded_at !== entry.bus.recorded_at;
      entry.bus = bus;
      this.paint(entry, bus.bus_id === selectedId, activeRoute);
      if (moved) this.moveTo(entry, bus, reducedMotion);
    }
  }

  destroy() {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    for (const entry of this.entries.values()) entry.marker.remove();
    this.entries.clear();
  }

  private create(bus: LiveBus): Entry {
    const icon = L.divIcon({
      className: "bus-marker",
      iconSize: [66, 70],
      iconAnchor: [33, 40],
      html: '<span class="bus-marker__body"><img src="/images/bus-marker.webp" alt="" width="66" height="54" draggable="false"><b></b></span>',
    });
    const marker = L.marker([bus.lat, bus.lng], { icon, zIndexOffset: 1000, riseOnHover: true }).addTo(this.map);
    const pose = { lat: bus.lat, lng: bus.lng };
    const entry: Entry = { marker, bus, from: pose, to: pose, now: pose, startedAt: 0 };
    marker.on("click", () => this.onSelect(entry.bus));
    this.entries.set(bus.bus_id, entry);
    return entry;
  }

  private paint({ marker, bus }: Entry, selected: boolean, activeRoute: string | null) {
    const el = marker.getElement();
    if (!el) return;
    const number = bus.route_code?.replace(/^R/, "") ?? "DC";
    el.dataset.selected = String(selected);
    el.dataset.dimmed = String(!selected && activeRoute !== null && bus.route_code !== activeRoute);
    // The picture faces right, so mirror it for buses heading west.
    el.dataset.west = String(bus.heading > 180 && bus.heading < 360);
    el.setAttribute("aria-label", `${busLabel(bus.bus_number)}, route ${number}`);
    const label = el.querySelector("b");
    if (label && label.textContent !== number) label.textContent = number;
  }

  private moveTo(entry: Entry, bus: LiveBus, reducedMotion: boolean) {
    entry.to = { lat: bus.lat, lng: bus.lng };
    const jumped = Math.hypot(bus.lng - entry.now.lng, bus.lat - entry.now.lat) > JUMP_DEGREES;
    entry.from = reducedMotion || jumped ? entry.to : entry.now;
    entry.startedAt = performance.now();
    this.frame ??= requestAnimationFrame(this.tick);
  }

  private tick = (time: number) => {
    let moving = false;
    for (const entry of this.entries.values()) {
      const { from, to } = entry;
      if (entry.now === to) continue;
      if (this.zooming) {
        moving = true;
        continue;
      }
      const t = Math.min(1, Math.max(0, (time - entry.startedAt) / GLIDE_MS));
      entry.now =
        t === 1 || from === to
          ? to
          : { lat: from.lat + (to.lat - from.lat) * t, lng: from.lng + (to.lng - from.lng) * t };
      entry.marker.setLatLng(entry.now);
      if (entry.now !== to) moving = true;
    }
    this.frame = moving ? requestAnimationFrame(this.tick) : null;
  };
}
