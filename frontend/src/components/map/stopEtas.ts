import type L from "leaflet";

type Box = [left: number, top: number, right: number, bottom: number];

const LABEL_HEIGHT = 20;
const GAP = 3;

const overlaps = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/**
 * Puts each stop's arrival time under its sign, or above it when that spot is taken.
 * Where stops are too close together to read, the label waits until the rider zooms in.
 */
export function placeEtas(map: L.Map, markers: Iterable<L.Marker>): void {
  const { classList } = map.getContainer();
  const stops = [...markers].flatMap((marker) => {
    const el = marker.getElement();
    const label = el?.querySelector<HTMLElement>(".stop-eta");
    if (!el || !label || el.hidden) return [];
    const picked = el.dataset.picked === "true";
    const onRoute = el.dataset.onroute === "true";
    const { x, y } = map.latLngToLayerPoint(marker.getLatLng());
    const isSign = picked || classList.contains("map-near") || (onRoute && classList.contains("map-mid"));
    const radius = isSign ? 14 : 7;
    return [{ label, picked, onRoute, x, y, radius, sign: [x - radius, y - radius, x + radius, y + radius] as Box }];
  });

  const taken: Box[] = [];
  for (const stop of stops.sort((a, b) => Number(b.onRoute) - Number(a.onRoute))) {
    const { label, x, y, radius } = stop;
    const half = ((label.textContent?.length ?? 0) * 7 + 14) / 2;
    const spots: ["below" | "above", number][] = [
      ["below", y + radius + 1],
      ["above", y - radius - 1 - LABEL_HEIGHT],
    ];
    // The picked stop already has a bubble with its name and time.
    const free =
      !stop.picked && label.textContent
        ? spots.find(([, top]) => {
            const box: Box = [x - half - GAP, top, x + half + GAP, top + LABEL_HEIGHT];
            return !taken.some((b) => overlaps(box, b)) && !stops.some((s) => s !== stop && overlaps(box, s.sign));
          })
        : undefined;
    label.dataset.place = free?.[0] ?? "off";
    if (free) taken.push([x - half, free[1], x + half, free[1] + LABEL_HEIGHT]);
  }
}
