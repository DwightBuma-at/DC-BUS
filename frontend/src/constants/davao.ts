export const DAVAO_CENTER: [number, number] = [7.0731, 125.6128];
export const DAVAO_DEFAULT_ZOOM = 12;

export const DAVAO_INITIAL_BOUNDS: [[number, number], [number, number]] = [
  [125.485, 7.01],
  [125.675, 7.16],
];

/** Pan limits. Looser than the city so the network can sit above a phone's bottom sheet. */
export const MAP_PAN_BOUNDS: [[number, number], [number, number]] = [
  [125.05, 6.6],
  [125.95, 7.62],
];

export const DAVAO_MAX_BOUNDS: [[number, number], [number, number]] = [
  [125.20, 6.90],
  [125.75, 7.62],
];

export const DAVAO_MIN_ZOOM = 10;
export const DAVAO_MAX_ZOOM = 18;
export const DISPLAY_TIMEZONE = "Asia/Manila";
export const SERVICE_HOURS_LABEL = "Mon–Sat, 6:00–10:00 AM & 4:00–9:00 PM";

export const MAP_STYLE_URL =
  (import.meta.env.VITE_MAP_STYLE_URL as string | undefined) ||
  "https://tiles.openfreemap.org/styles/liberty";
