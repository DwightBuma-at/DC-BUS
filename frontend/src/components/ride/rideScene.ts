import { Map as GlMap, MercatorCoordinate, setWorkerUrl, type CustomLayerInterface } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import * as THREE from "three";
import { loadRideStyle, metresWide } from "@/components/map/mapStyle";
import { pointAt, type LngLat, type MeasuredLine } from "@/utils/geo";
import { createBus, createMountApo, createStop, Palms, type BusModel, type StopModel } from "./models";

setWorkerUrl(workerUrl);

export type RideView = "outside" | "driver";

export interface RideStop {
  name: string;
  km: number;
  eta: string;
}

const M_PER_LAT = 110_574;
const M_PER_LNG = 111_320 * Math.cos((7.08 * Math.PI) / 180);
/** Traffic keeps right in the Philippines. */
const LANE_M = 2.8;
const TREE_GAP_KM = 0.026;
const TREES_AHEAD_KM = 0.32;
const STOP_SIGNS = 3;
const MOUNT_APO: LngLat = [125.2708, 6.9875];
/** The mountain is 30 km away. Drawn nearer and smaller, it looks the same and stays in view range. */
const HORIZON_M = 1500;
/** How far the bus drives before the streets around it are read again. */
const SURVEY_KM = 0.12;
const SURVEY_RADIUS_M = 480;

const rad = (deg: number) => (deg * Math.PI) / 180;
const turnBetween = (from: number, to: number) => ((to - from + 540) % 360) - 180;
/** Steady pseudo-random number per tree, so a tree looks the same every time it is passed. */
const noise = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

const offset = ([lng, lat]: LngLat, heading: number, ahead: number, right: number): LngLat => {
  const [sin, cos] = [Math.sin(rad(heading)), Math.cos(rad(heading))];
  return [lng + (ahead * sin + right * cos) / M_PER_LNG, lat + (ahead * cos - right * sin) / M_PER_LAT];
};

function metresToSegment(p: LngLat, a: LngLat, b: LngLat): number {
  const [ax, ay] = [(a[0] - p[0]) * M_PER_LNG, (a[1] - p[1]) * M_PER_LAT];
  const [dx, dy] = [(b[0] - a[0]) * M_PER_LNG, (b[1] - a[1]) * M_PER_LAT];
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lengthSq));
  return Math.hypot(ax + t * dx, ay + t * dy);
}

/** Half the drawn width of a road plus its kerb, in metres. */
const roadReach = (kind: unknown) =>
  /motorway|trunk|primary/.test(String(kind)) ? 10 : /secondary|tertiary/.test(String(kind)) ? 7 : 5;

interface Survey {
  km: number;
  roads: { a: LngLat; b: LngLat; reach: number }[];
  /** West, south, east, north. */
  blocks: [number, number, number, number][];
}

interface Tree {
  at: LngLat;
  size: number;
  turn: number;
}

/** Street-level 3D view of one route. The owner says how far along the bus is; the scene does the rest. */
export class RideScene {
  private map: GlMap | null = null;
  private destroyed = false;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.Camera();
  private renderer: THREE.WebGLRenderer | null = null;
  private readonly bus: BusModel;
  private readonly signs: StopModel[] = [];
  private readonly palms = new Palms(48);
  private readonly apo = createMountApo();
  private survey: Survey | null = null;
  /** Decided trees by slot. Null means there is a road or a house there. */
  private readonly trees = new Map<number, Tree | null>();

  private view: RideView = "outside";
  private km = 0;
  private heading: number;
  private cameraHeading: number;
  /** 0 is outside, 1 is the driver's seat. In between, the camera flies. */
  private blend = 0;
  private lookYaw = 0;
  private looking = false;
  private stops: RideStop[] = [];

  constructor(
    container: HTMLElement,
    private readonly line: MeasuredLine,
    route: { number: string; destination: string; color: string },
    startKm: number,
    private readonly reducedMotion: boolean,
    onReady: () => void,
    onError: () => void
  ) {
    this.km = startKm;
    this.heading = this.headingAt(startKm);
    this.cameraHeading = this.heading;
    this.bus = createBus(route.number, route.destination);
    this.scene.add(this.apo, this.bus.group, this.palms.group);
    this.scene.add(new THREE.HemisphereLight("#ffffff", "#b7c7d9", 2.2));
    const sun = new THREE.DirectionalLight("#fff4dc", 1.9);
    sun.position.set(-40, 80, 30);
    this.scene.add(sun);
    for (let i = 0; i < STOP_SIGNS; i++) {
      const sign = createStop();
      sign.group.visible = false;
      this.signs.push(sign);
      this.scene.add(sign.group);
    }

    loadRideStyle()
      .then((style) => {
        if (this.destroyed) return;
        const map = new GlMap({
          container,
          style,
          center: pointAt(line, startKm),
          zoom: 19,
          maxZoom: 24,
          maxPitch: 85,
          interactive: false,
          attributionControl: false,
          centerClampedToGround: false,
          pixelRatio: Math.min(window.devicePixelRatio, 1.5),
          canvasContextAttributes: { antialias: true },
          fadeDuration: 0,
        });
        this.map = map;
        this.place();
        map.once("load", () => {
          if (this.destroyed) return;
          this.addRoute(map, route.color);
          map.addLayer(this.models(map));
          onReady();
        });
      })
      .catch(() => !this.destroyed && onError());
  }

  setView(view: RideView) {
    this.view = view;
    if (this.reducedMotion) this.blend = view === "driver" ? 1 : 0;
  }

  setStops(stops: RideStop[]) {
    this.stops = stops;
  }

  /** Turns the rider's head while dragging. */
  look(degrees: number) {
    this.looking = true;
    this.lookYaw = Math.max(-150, Math.min(150, this.lookYaw + degrees));
  }

  stopLooking() {
    this.looking = false;
  }

  /** Moves everything to `km`, `dt` seconds after the last frame. Returns how hard the bus is turning. */
  frame(km: number, dt: number): number {
    const moved = (km - this.km) * 1000;
    this.km = km;
    // A long jump is a new position, not driving.
    const jumped = Math.abs(moved) > 60;
    if (!jumped) this.bus.roll(moved);
    const wanted = this.headingAt(km);
    const turning = turnBetween(this.heading, wanted);
    this.heading = jumped ? wanted : this.heading + turning * Math.min(1, dt * 6);
    this.cameraHeading = jumped
      ? wanted
      : this.cameraHeading + turnBetween(this.cameraHeading, this.heading) * Math.min(1, dt * (this.blend > 0.5 ? 5 : 1.8));

    const target = this.view === "driver" ? 1 : 0;
    this.blend += Math.sign(target - this.blend) * Math.min(Math.abs(target - this.blend), dt * 1.3);
    if (!this.looking) this.lookYaw *= Math.max(0, 1 - dt * 3);
    this.place();
    // Steer towards the road a little ahead.
    return turnBetween(this.heading, this.headingAt(km + 0.008));
  }

  destroy() {
    this.destroyed = true;
    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      (object.geometry as THREE.BufferGeometry).dispose();
      const material = object.material as THREE.Material & { map?: THREE.Texture | null };
      material.map?.dispose();
      material.dispose();
    });
    this.renderer?.dispose();
    this.map?.remove();
    this.map = null;
  }

  private headingAt(km: number): number {
    const a = pointAt(this.line, Math.max(0, Math.min(km, this.line.total - 0.012) - 0.004));
    const b = pointAt(this.line, Math.max(0.012, km + 0.008));
    return (Math.atan2((b[0] - a[0]) * M_PER_LNG, (b[1] - a[1]) * M_PER_LAT) * 180) / Math.PI;
  }

  /** Centre of the bus: in its lane, with corners rounded off. */
  private busAt(): LngLat {
    const a = pointAt(this.line, this.km - 0.005);
    const b = pointAt(this.line, this.km + 0.005);
    return offset([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], this.heading, 0, LANE_M);
  }

  private place() {
    if (!this.map) return;
    const at = this.busAt();
    const t = this.blend * this.blend * (3 - 2 * this.blend);
    const mix = (outside: number, driver: number) => outside + (driver - outside) * t;
    // Tall phone screens see less to the sides, so stand further back.
    const { clientWidth, clientHeight } = this.map.getContainer();
    const narrow = Math.max(1, Math.min(1.5, (1.3 * clientHeight) / clientWidth / 1.3));

    const facing = this.cameraHeading + this.lookYaw;
    // Outside, dragging orbits the bus. Inside, it turns the driver's head.
    const pivot = offset(at, this.heading, mix(0, 3.6), mix(0, -0.55));
    const eye = offset(pivot, facing, mix(-16 * narrow, 0), 0);
    const target = offset(pivot, facing, mix(9, 16), 0);
    this.map.setVerticalFieldOfView(mix(42, 52));
    this.map.jumpTo(this.map.calculateCameraOptionsFromTo(
      { lng: eye[0], lat: eye[1] } as never, mix(7.6 * narrow, 2.55),
      { lng: target[0], lat: target[1] } as never, mix(1.6, 1.15)
    ));
  }

  private addRoute(map: GlMap, color: string) {
    map.addSource("ride-route", {
      type: "geojson",
      tolerance: 0,
      data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: this.line.coords } },
    });
    const below = map.getLayer("building-3d") ? "building-3d" : undefined;
    map.addLayer(
      {
        id: "ride-centre", type: "line", source: "ride-route",
        paint: { "line-color": "#ffffff", "line-width": metresWide(0.2), "line-dasharray": [14, 14], "line-opacity": 0.9 },
      },
      below
    );
    map.addLayer(
      {
        id: "ride-route", type: "line", source: "ride-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": color, "line-width": metresWide(2), "line-offset": metresWide(LANE_M), "line-opacity": 0.75 },
      },
      below
    );
  }

  private models(map: GlMap): CustomLayerInterface {
    return {
      id: "ride-models",
      type: "custom",
      renderingMode: "3d",
      onAdd: (_map, gl) => {
        this.renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl as WebGL2RenderingContext, antialias: true });
        this.renderer.autoClear = false;
      },
      render: (_gl, { defaultProjectionData }) => {
        if (!this.renderer) return;
        const origin = this.busAt();
        this.arrange(origin);
        const { x, y } = MercatorCoordinate.fromLngLat({ lng: origin[0], lat: origin[1] });
        const s = MercatorCoordinate.fromLngLat({ lng: origin[0], lat: origin[1] }).meterInMercatorCoordinateUnits();
        // Metres around the bus (x east, y up, z south) to map units (x east, y south, z up).
        const toMap = new THREE.Matrix4().set(s, 0, 0, x, 0, 0, s, y, 0, s, 0, 0, 0, 0, 0, 1);
        this.camera.projectionMatrix.fromArray(defaultProjectionData.mainMatrix as unknown as number[]).multiply(toMap);
        this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
        this.renderer.resetState();
        this.renderer.render(this.scene, this.camera);
      },
    };
  }

  /** Puts the bus, signs and trees around the current origin. */
  private arrange(origin: LngLat) {
    const local = ([lng, lat]: LngLat) => ({ x: (lng - origin[0]) * M_PER_LNG, z: -(lat - origin[1]) * M_PER_LAT });
    this.bus.group.rotation.y = -rad(this.heading);
    this.bus.group.visible = this.blend < 0.72;

    const ahead = this.stops.filter((s) => s.km > this.km - 0.012).slice(0, STOP_SIGNS);
    this.signs.forEach((sign, i) => {
      const stop = ahead[i];
      sign.group.visible = Boolean(stop) && stop.km - this.km < 0.9;
      if (!stop) return;
      const { x, z } = local(offset(pointAt(this.line, stop.km), this.headingAt(stop.km), 0, 10.5));
      sign.group.position.set(x, 0, z);
      // Keep far signs readable.
      const size = Math.max(0.8, Math.min(2.6, Math.hypot(x, z) / 80));
      sign.group.scale.setScalar(size);
      sign.board.rotation.y = -rad(this.cameraHeading + this.lookYaw);
      sign.setText(stop.name, stop.eta, i === 0);
    });

    const toApo = Math.atan2((MOUNT_APO[0] - origin[0]) * M_PER_LNG, (MOUNT_APO[1] - origin[1]) * M_PER_LAT);
    this.apo.position.set(Math.sin(toApo) * HORIZON_M, 0, -Math.cos(toApo) * HORIZON_M);
    this.apo.rotation.y = -toApo;

    this.readStreets(origin);
    const first = Math.floor((this.km - 0.05) / TREE_GAP_KM);
    const last = Math.ceil((this.km + TREES_AHEAD_KM) / TREE_GAP_KM);
    const shown = [];
    for (let slot = first; slot <= last; slot++) {
      for (const side of [-1, 1]) {
        const key = slot * 2 + (side > 0 ? 1 : 0);
        let tree = this.trees.get(key);
        if (tree === undefined) {
          tree = this.plant(key, side);
          if (tree === undefined) continue;
          this.trees.set(key, tree);
        }
        if (tree) shown.push({ ...local(tree.at), size: tree.size, turn: tree.turn });
      }
    }
    this.palms.place(shown);
  }

  /** Notes the roads and houses nearby, so palms stand beside the street and not on it. */
  private readStreets(origin: LngLat) {
    if (!this.map || (this.survey && Math.abs(this.survey.km - this.km) < SURVEY_KM) || !this.map.areTilesLoaded()) return;
    const near = ([lng, lat]: LngLat) =>
      Math.abs(lng - origin[0]) * M_PER_LNG < SURVEY_RADIUS_M && Math.abs(lat - origin[1]) * M_PER_LAT < SURVEY_RADIUS_M;
    const survey: Survey = { km: this.km, roads: [], blocks: [] };
    for (const { geometry, properties } of this.map.querySourceFeatures("openmaptiles", { sourceLayer: "transportation" })) {
      const parts =
        geometry.type === "LineString" ? [geometry.coordinates] : geometry.type === "MultiLineString" ? geometry.coordinates : [];
      for (const part of parts as LngLat[][]) {
        for (let i = 1; i < part.length; i++) {
          if (near(part[i - 1]) || near(part[i])) survey.roads.push({ a: part[i - 1], b: part[i], reach: roadReach(properties.class) });
        }
      }
    }
    for (const { geometry } of this.map.querySourceFeatures("openmaptiles", { sourceLayer: "building" })) {
      const shapes = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.type === "MultiPolygon" ? geometry.coordinates : [];
      for (const [ring] of shapes as LngLat[][][]) {
        if (!near(ring[0])) continue;
        const [lngs, lats] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
        survey.blocks.push([Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)]);
      }
    }
    this.survey = survey;
  }

  /** Undefined means "ask again later": the streets there have not been read yet. */
  private plant(key: number, side: number): Tree | null | undefined {
    const km = (Math.floor(key / 2) + noise(key) * 0.6) * TREE_GAP_KM;
    if (km < 0 || km > this.line.total || noise(key + 0.5) < 0.35) return null;
    if (this.stops.some((s) => Math.abs(s.km - km) < 0.018)) return null;
    if (!this.survey) return undefined;
    const at = offset(pointAt(this.line, km), this.headingAt(km), 0, side * (12 + noise(key + 0.2) * 3));
    const inHouse = this.survey.blocks.some(
      ([west, south, east, north]) =>
        at[0] > west - 1.5 / M_PER_LNG && at[0] < east + 1.5 / M_PER_LNG && at[1] > south - 1.5 / M_PER_LAT && at[1] < north + 1.5 / M_PER_LAT
    );
    const onRoad = this.survey.roads.some(({ a, b, reach }) => metresToSegment(at, a, b) < reach);
    return inHouse || onRoad ? null : { at, size: 0.85 + noise(key + 0.7) * 0.5, turn: noise(key + 0.9) * 6.28 };
  }
}
