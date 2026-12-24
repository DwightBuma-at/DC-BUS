import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";
import { MAP_STYLE_URL } from "@/constants/davao";

const HIDDEN = /^(natural_earth|building-3d|poi_transit|road_area_pattern|landcover_wetland|park_outline|highway-shield|road_shield|boundary_3)/;

/** The familiar street-map look: pale land, blue water, white streets, yellow highways. */
function recolour(layer: LayerSpecification): LayerSpecification {
  const { id } = layer;
  const paint = (props: Record<string, unknown>) =>
    ({ ...layer, paint: { ...(layer.paint as object | undefined), ...props } }) as LayerSpecification;

  if (layer.type === "background") return paint({ "background-color": "#f5f6f8" });
  if (id === "water") return paint({ "fill-color": "#a9dbf8" });
  if (id.startsWith("waterway") && layer.type === "line") return paint({ "line-color": "#a9dbf8" });
  if (id === "landuse_residential") return paint({ "fill-color": "#eef0f4", "fill-opacity": 0.7 });
  if (/^(park|landcover_wood|landcover_grass)$/.test(id)) {
    return paint({ "fill-color": "#c9ebcb", "fill-opacity": id === "park" ? 0.8 : 0.45, "fill-outline-color": "rgba(0,0,0,0)" });
  }
  if (/^landuse_(pitch|track|cemetery)$/.test(id)) return paint({ "fill-color": "#d5efd6" });
  if (id === "landuse_school") return paint({ "fill-color": "#eceff6" });
  if (id === "landuse_hospital") return paint({ "fill-color": "#fbe9eb" });
  if (id === "building") return paint({ "fill-color": "#e6e9ee", "fill-outline-color": "#d9dee6" });
  if (layer.type === "line" && /motorway|trunk_primary/.test(id)) {
    return paint({ "line-color": id.endsWith("casing") ? "#f1c65b" : "#fde293" });
  }
  if (layer.type === "line" && /casing$/.test(id)) return paint({ "line-color": "#d9dfe8" });
  if (layer.type === "line" && /(secondary_tertiary|link|minor|street|service_track)$/.test(id)) {
    return paint({ "line-color": "#ffffff" });
  }
  if (layer.type === "symbol" && /^(label|highway-name|poi)/.test(id)) {
    return paint({ "text-color": /^label_(city|town)/.test(id) ? "#24344f" : "#5d6b82", "text-halo-color": "#ffffff" });
  }
  return layer;
}

let cached: Promise<StyleSpecification> | null = null;

function fetchStyle(): Promise<StyleSpecification> {
  cached ??= fetch(MAP_STYLE_URL, { signal: AbortSignal.timeout(15_000) })
    .then((response) => {
      if (!response.ok) throw new Error(`Map style: HTTP ${response.status}`);
      return response.json() as Promise<StyleSpecification>;
    })
    .then((style) => ({
      ...style,
      sources: Object.fromEntries(Object.entries(style.sources).filter(([id]) => id !== "ne2_shaded")),
    }))
    .catch((error: unknown) => {
      cached = null; // Let "Try again" really try again.
      throw error;
    });
  return cached;
}

export async function loadMapStyle(): Promise<StyleSpecification> {
  const style = await fetchStyle();
  return { ...style, layers: style.layers.filter((l) => !HIDDEN.test(l.id)).map(recolour) };
}

/** Line width in real metres at Davao's latitude, so roads keep their size next to a 3D bus. */
export function metresWide(metres: number): ExpressionSpecification {
  const pxPerMetre = (zoom: number) => (512 * 2 ** zoom) / (40_075_016 * Math.cos((7.08 * Math.PI) / 180));
  return ["interpolate", ["exponential", 2], ["zoom"], 10, metres * pxPerMetre(10), 24, metres * pxPerMetre(24)];
}

const ROAD_METRES: [RegExp, number][] = [
  [/motorway$|trunk_primary$/, 17],
  [/secondary_tertiary$/, 11],
  [/link$/, 7],
  [/minor$|street$/, 7],
  [/service_track$/, 4.5],
  [/path_pedestrian$/, 2],
];

function rideLayer(layer: LayerSpecification): LayerSpecification[] {
  const { id } = layer;
  const paint = (props: Record<string, unknown>) =>
    [{ ...layer, minzoom: undefined, paint: props }].map((l) => {
      delete l.minzoom;
      return l as unknown as LayerSpecification;
    });

  if (layer.type === "background") return paint({ "background-color": "#e3eedf" });
  if (id === "water") return paint({ "fill-color": "#7cc4f2" });
  if (/^(park|landcover_wood|landcover_grass|landuse_pitch|landuse_cemetery)$/.test(id)) return paint({ "fill-color": "#c3e2ba" });
  if (id === "landuse_residential") return paint({ "fill-color": "#e9efe6" });
  if (id === "waterway_river") return paint({ "line-color": "#7cc4f2", "line-width": metresWide(12) });
  if (id === "building-3d") {
    return [
      {
        ...layer,
        paint: {
          "fill-extrusion-base": ["get", "render_min_height"],
          "fill-extrusion-height": ["get", "render_height"],
          "fill-extrusion-color": ["interpolate", ["linear"], ["get", "render_height"], 3, "#f3f7ff", 9, "#cfe2fd", 30, "#8fbcf9"],
          "fill-extrusion-opacity": 1,
        },
      } as LayerSpecification,
    ];
  }
  if (layer.type === "line" && /^(road|bridge)_/.test(id) && !/rail/.test(id)) {
    const metres = ROAD_METRES.find(([name]) => name.test(id.replace(/_casing$/, "")))?.[1];
    if (!metres) return [];
    // Casings become pale kerbs.
    return id.endsWith("_casing")
      ? paint({ "line-color": "#f6f8fb", "line-width": metresWide(metres + 3) })
      : paint({ "line-color": /path/.test(id) ? "#f6f8fb" : "#8e9bb0", "line-width": metresWide(metres) });
  }
  return [];
}

/** Street-level version for the 3D ride: real road widths, standing buildings, no labels. */
export async function loadRideStyle(): Promise<StyleSpecification> {
  const style = await fetchStyle();
  return {
    ...style,
    layers: style.layers.flatMap(rideLayer),
    sky: {
      "sky-color": "#4d9bf5",
      "horizon-color": "#dcedff",
      "fog-color": "#dcedff",
      "sky-horizon-blend": 0.7,
      "horizon-fog-blend": 0.6,
      "fog-ground-blend": 0.6,
    },
    light: { anchor: "map", position: [1.4, 220, 40], color: "#ffffff", intensity: 0.16 },
  };
}
