import "leaflet/dist/leaflet.css";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import L from "leaflet";
import { LocateFixed, Maximize, Minus, Plus } from "lucide-react";
import { setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
// MapLibre 6 looks for its worker next to its own bundle, which Vite moves.
// Keep it as ?url, not ?worker: minifying the worker a second time breaks it in production.
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { useEffect, useRef, useState } from "react";
import { DAVAO_INITIAL_BOUNDS, DAVAO_MIN_ZOOM, MAP_PAN_BOUNDS } from "@/constants/davao";
import type { Direction, LiveBus, LiveRoute, LiveStop } from "@/types/live";
import { etaText, type ArrivalsAt } from "@/utils/arrivals";
import { formatDistance, type LngLat } from "@/utils/geo";
import { geometryFor, stopsFor } from "@/utils/routeName";
import type { RouteProgressResult } from "@/utils/routeProgress";
import { useMediaQuery } from "@/utils/useMediaQuery";
import type { LocationState, UserPosition } from "@/utils/useUserLocation";
import { LiveBuses } from "./liveBuses";
import { loadMapStyle } from "./mapStyle";
import { placeEtas } from "./stopEtas";

setWorkerUrl(workerUrl);

const LINE = { South: "#1257e0", North: "#0a86d1" } as const;
/** Below this zoom, stops are dots; above it, bus-stop signs. */
const SIGN_ZOOM = 13.5;
/** The chosen route has room for signs a little earlier. */
const ROUTE_SIGN_ZOOM = 12;
/** Far enough out to see the whole world, for riders who are not in Davao. */
const WORLD_MIN_ZOOM = 2;
/** Good enough to stop re-centring on better readings, in metres. */
const SHARP_FIX = 30;

/** Close in on a sharp position; stay further out when the phone or laptop is only guessing. */
function zoomForAccuracy({ lat, accuracy }: UserPosition): number {
  const metresPerPxAtZoom0 = 156_543 * Math.cos((lat * Math.PI) / 180);
  const zoom = Math.log2((metresPerPxAtZoom0 * 120) / Math.max(accuracy, 1));
  return Math.min(16, Math.max(3, Math.floor(zoom)));
}

export interface MapInsets {
  left: number;
  bottom: number;
}

interface LiveMapProps {
  routes: LiveRoute[];
  stops: LiveStop[];
  buses: LiveBus[];
  direction: Direction;
  selectedRoute: LiveRoute | null;
  selectedBus: LiveBus | null;
  selectedStop: LiveStop | null;
  progress: RouteProgressResult | null;
  hoveredRoute: string | null;
  following: boolean;
  arrivalsAt: ArrivalsAt;
  user: UserPosition | null;
  userState: LocationState;
  userPlace: string | null;
  /** Goes up each time the panel asks to see the rider on the map. */
  showMe: number;
  /** How much of the map the panel covers, in px. */
  insets: MapInsets;
  onLocate: () => void;
  onSelectRoute: (code: string) => void;
  onSelectBus: (bus: LiveBus) => void;
  onSelectStop: (code: string) => void;
  onClear: () => void;
  onStopFollowing: () => void;
}

const toLatLngs = (coords: LngLat[]): L.LatLngTuple[] => coords.map(([lng, lat]) => [lat, lng]);
const toBounds = ([[west, south], [east, north]]: [LngLat, LngLat]) => L.latLngBounds([south, west], [north, east]);

const STOP_SIGN =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6v6M16 6v6M4 12h16M7 18H5a1 1 0 0 1-1-1V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v10a1 1 0 0 1-1 1h-2M10 18h4"/><circle cx="8.5" cy="18" r="1.6"/><circle cx="15.5" cy="18" r="1.6"/></svg>';

function stopBubble(name: string, eta: string | null): HTMLElement {
  const bubble = document.createElement("span");
  bubble.append(name);
  if (eta) {
    const time = document.createElement("strong");
    time.textContent = eta;
    bubble.append(time);
  }
  return bubble;
}

/** Built from text nodes, because the place name comes from another service. */
function userBubble(place: string | null, accuracy: number): HTMLElement {
  const bubble = document.createElement("span");
  const name = document.createElement("b");
  name.textContent = place ?? "You’re here";
  const note = document.createElement("small");
  note.textContent = `(outside Davao City) · within ${formatDistance(accuracy).replace(" ", "\u00a0")}`;
  bubble.append(name, note);
  return bubble;
}

export function LiveMap(props: LiveMapProps) {
  const {
    routes, stops, buses, direction, selectedRoute, selectedBus, selectedStop,
    progress, hoveredRoute, following, arrivalsAt, user, userState, userPlace, showMe, insets,
  } = props;

  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const [baseFailed, setBaseFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const busesRef = useRef<LiveBuses | null>(null);
  const stopMarkers = useRef(new Map<string, L.Marker>());
  const lines = useRef(new Map<string, L.Polyline>());
  const userLayer = useRef<{ dot: L.Marker; range: L.Circle } | null>(null);
  const centreOnUser = useRef(false);
  const centredAccuracy = useRef(Infinity);
  const framed = useRef(false);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  // Map listeners are attached once, so they read the current props from here.
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  const fit = (target: L.Map, bounds: L.LatLngBounds, animate = !reducedMotion) => {
    const { left, bottom } = latest.current.insets;
    const phone = left === 0;
    target.fitBounds(bounds, {
      paddingTopLeft: phone ? [28, 84] : [left + 36, 64],
      paddingBottomRight: [phone ? 28 : 64, bottom + 24],
      animate,
      duration: 0.7,
    });
  };

  /** Centres a point in the part of the map the panel leaves free. */
  const focusOn = (target: L.Map, at: L.LatLngExpression, zoom: number, options: L.ZoomPanOptions) => {
    const { left, bottom } = latest.current.insets;
    const point = target.project(at, zoom).add([-left / 2, bottom / 2]);
    target.setView(target.unproject(point, zoom), zoom, options);
  };

  /** The map is held to Davao City until a rider elsewhere asks to see where they are. */
  const goToUser = (target: L.Map, at: UserPosition) => {
    if (latest.current.userState === "outside") {
      target.setMaxBounds(undefined);
      target.setMinZoom(WORLD_MIN_ZOOM);
    }
    framed.current = true;
    centredAccuracy.current = at.accuracy;
    focusOn(target, [at.lat, at.lng], zoomForAccuracy(at), { animate: !reducedMotion, duration: 0.8 });
  };

  useEffect(() => {
    if (!containerRef.current) return;
    const created = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: false,
      minZoom: DAVAO_MIN_ZOOM,
      maxZoom: 18,
      zoomSnap: 0.5,
      wheelPxPerZoomLevel: 90,
      maxBounds: toBounds(MAP_PAN_BOUNDS),
      maxBoundsViscosity: 0.8,
    });
    L.control.attribution({ position: "bottomright", prefix: false }).addTo(created);
    fit(created, toBounds(DAVAO_INITIAL_BOUNDS), false);

    const markZoom = () => {
      const { classList } = created.getContainer();
      classList.toggle("map-near", created.getZoom() >= SIGN_ZOOM);
      classList.toggle("map-mid", created.getZoom() >= ROUTE_SIGN_ZOOM);
    };
    markZoom();
    created.on("zoomend", markZoom);
    created.on("dragstart", () => latest.current.onStopFollowing());
    // Once someone moves the map themselves, better readings no longer re-centre it.
    const takeOver = () => {
      centreOnUser.current = false;
    };
    created.getContainer().addEventListener("pointerdown", takeOver);
    created.getContainer().addEventListener("wheel", takeOver, { passive: true });
    created.on("click", () => latest.current.onClear());

    const markers = stopMarkers.current;
    const drawn = lines.current;
    busesRef.current = new LiveBuses(created, (bus) => latest.current.onSelectBus(bus));
    setMap(created);
    return () => {
      busesRef.current?.destroy();
      busesRef.current = null;
      userLayer.current = null;
      markers.clear();
      drawn.clear();
      created.remove();
      setMap(null);
    };
    // The map is built once; `fit` only reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Streets. Routes, stops and buses are separate layers, so they work even if this fails.
  useEffect(() => {
    if (!map) return;
    let cancelled = false;
    let layer: L.Layer | null = null;
    setBaseFailed(false);
    loadMapStyle()
      .then((style) => {
        if (cancelled) return;
        layer = maplibreGL({
          style,
          pixelRatio: Math.min(window.devicePixelRatio, 2),
          attributionControl: false,
        }).addTo(map);
        map.attributionControl.addAttribution(
          '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        );
      })
      .catch(() => !cancelled && setBaseFailed(true));
    return () => {
      cancelled = true;
      // On unmount the map is already gone and took this layer with it.
      if (layer && map.hasLayer(layer) && map.getPane("tilePane")) layer.remove();
    };
  }, [map, attempt]);

  useEffect(() => {
    if (!map) return;
    const group = L.layerGroup().addTo(map);
    const drawn = lines.current;
    for (const route of routes) {
      const coords = geometryFor(route, direction)?.geometry.coordinates;
      if (!coords) continue;
      const path = toLatLngs(coords);
      const line = L.polyline(path, { color: LINE[route.corridor], weight: 4.5, interactive: false }).addTo(group);
      drawn.set(route.code, line);
      // A wide invisible line, so a finger can hit it.
      L.polyline(path, { weight: 22, opacity: 0 })
        .on("click", (event) => {
          if (latest.current.selectedRoute) return;
          L.DomEvent.stopPropagation(event);
          latest.current.onSelectRoute(route.code);
        })
        .addTo(group);
    }
    return () => {
      drawn.clear();
      group.remove();
    };
  }, [map, routes, direction]);

  const selectedCode = selectedRoute?.code ?? null;
  useEffect(() => {
    for (const [code, line] of lines.current) {
      if (selectedCode) line.setStyle({ opacity: 0.12, weight: 4 });
      else if (hoveredRoute) line.setStyle({ opacity: code === hoveredRoute ? 1 : 0.2, weight: code === hoveredRoute ? 7 : 4 });
      else line.setStyle({ opacity: 0.85, weight: 4.5 });
      if (code === hoveredRoute) line.bringToFront();
    }
  }, [map, routes, direction, selectedCode, hoveredRoute]);

  useEffect(() => {
    if (!map || !selectedRoute) return;
    const whole = geometryFor(selectedRoute, direction)?.geometry.coordinates ?? [];
    const group = L.layerGroup().addTo(map);
    const draw = (coords: LngLat[], options: L.PolylineOptions) =>
      coords.length > 1 && L.polyline(toLatLngs(coords), { interactive: false, ...options }).addTo(group);
    draw(whole, { color: "#ffffff", weight: 11 });
    if (progress) draw(progress.travelled, { color: "#a9c5f5", weight: 6 });
    draw(progress ? progress.remaining : whole, { color: LINE[selectedRoute.corridor], weight: 6 });
    return () => void group.remove();
  }, [map, selectedRoute, direction, progress]);

  useEffect(() => {
    if (!map) return;
    const markers = stopMarkers.current;
    for (const stop of stops) {
      if (stop.lat === null || stop.lng === null) continue;
      const marker = L.marker([stop.lat, stop.lng], {
        icon: L.divIcon({ className: "stop-marker", iconSize: [32, 32], html: `<span>${STOP_SIGN}</span><b class="stop-eta" data-place="off"></b>` }),
        alt: `Bus stop, ${stop.name}`,
      })
        .bindTooltip(
          () => stopBubble(stop.name, etaText(latest.current.arrivalsAt(stop.code, latest.current.selectedRoute?.code, latest.current.direction)[0])),
          { direction: "top", offset: [0, -14], className: "stop-tip" }
        )
        .on("click", () => latest.current.onSelectStop(stop.code))
        .addTo(map);
      markers.set(stop.code, marker);
    }
    return () => {
      for (const marker of markers.values()) marker.remove();
      markers.clear();
    };
  }, [map, stops]);

  // On a route, show only its own stops.
  useEffect(() => {
    const onRoute = selectedRoute && new Set(stopsFor(selectedRoute, direction).map((s) => s.code));
    for (const [code, marker] of stopMarkers.current) {
      const el = marker.getElement();
      if (!el) continue;
      const picked = code === selectedStop?.code;
      el.dataset.picked = String(picked);
      el.dataset.onroute = String(Boolean(onRoute?.has(code)));
      el.hidden = Boolean(onRoute && !onRoute.has(code) && !picked);
      marker.setZIndexOffset(picked ? 1500 : 0);
    }
  }, [map, stops, selectedRoute, direction, selectedStop]);

  // Every stop carries its next arrival.
  useEffect(() => {
    if (!map) return;
    for (const stop of stops) {
      const el = stopMarkers.current.get(stop.code)?.getElement();
      const label = el?.querySelector<HTMLElement>(".stop-eta");
      if (!el || !label) continue;
      const eta = etaText(arrivalsAt(stop.code, selectedCode ?? undefined, direction)[0]);
      if (label.textContent !== (eta ?? "")) label.textContent = eta ?? "";
      el.setAttribute("aria-label", `Bus stop, ${stop.name}${eta ? `, next bus ${eta}` : ""}`);
    }
    const place = () => placeEtas(map, stopMarkers.current.values());
    place();
    map.on("zoomend", place);
    return () => void map.off("zoomend", place);
  }, [map, stops, arrivalsAt, selectedCode, direction, selectedStop]);

  // The chosen stop keeps its name and next arrival on the map.
  const pickedEta = selectedStop ? etaText(arrivalsAt(selectedStop.code)[0]) : null;
  useEffect(() => {
    if (!map || !selectedStop || selectedStop.lat === null || selectedStop.lng === null) return;
    const tip = L.tooltip({ permanent: true, direction: "top", offset: [0, -22], className: "stop-tip stop-tip--picked" })
      .setLatLng([selectedStop.lat, selectedStop.lng])
      .setContent(stopBubble(selectedStop.name, pickedEta))
      .addTo(map);
    return () => void tip.remove();
  }, [map, selectedStop, pickedEta]);

  // Bring the chosen route into view. Runs on a new choice, not on every bus report.
  useEffect(() => {
    const { selectedRoute: route, selectedStop: stop } = latest.current;
    if (!map || !route || stop) return;
    const coords = geometryFor(route, direction)?.geometry.coordinates;
    if (coords) fit(map, L.latLngBounds(toLatLngs(coords)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, selectedCode, direction]);

  useEffect(() => {
    if (!map || !selectedStop || selectedStop.lat === null || selectedStop.lng === null) return;
    focusOn(map, [selectedStop.lat, selectedStop.lng], Math.max(map.getZoom(), 15), {
      animate: !reducedMotion,
      duration: 0.6,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, selectedStop]);

  // The sheet reports its height after the map is built, so frame the network again, until something is chosen.
  useEffect(() => {
    if (!map || framed.current) return;
    if (selectedCode || selectedStop) framed.current = true;
    else fit(map, toBounds(DAVAO_INITIAL_BOUNDS), false);
    const settle = () => {
      framed.current = true;
    };
    map.on("dragstart zoomstart", settle);
    return () => void map.off("dragstart zoomstart", settle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, insets, selectedCode, selectedStop]);

  useEffect(() => {
    if (map) busesRef.current?.update(buses, selectedBus?.bus_id ?? null, selectedCode, reducedMotion);
  }, [map, buses, selectedBus?.bus_id, selectedCode, reducedMotion]);

  useEffect(() => {
    if (!map || !following || !selectedBus) return;
    const closingIn = map.getZoom() < 15;
    // Constant speed between reports, so the map moves with the bus.
    focusOn(map, [selectedBus.lat, selectedBus.lng], closingIn ? 16 : map.getZoom(), {
      animate: !reducedMotion,
      duration: closingIn ? 0.9 : 2.2,
      easeLinearity: closingIn ? 0.25 : 1,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, following, selectedBus]);

  useEffect(() => {
    if (!map) return;
    if (!user) {
      userLayer.current?.dot.remove();
      userLayer.current?.range.remove();
      userLayer.current = null;
      return;
    }
    const at: L.LatLngTuple = [user.lat, user.lng];
    if (!userLayer.current) {
      const range = L.circle(at, { radius: user.accuracy, stroke: false, fillColor: "#1257e0", fillOpacity: 0.12, interactive: false }).addTo(map);
      const dot = L.marker(at, {
        icon: L.divIcon({ className: "user-dot", iconSize: [22, 22], html: "<span></span>" }),
        interactive: false,
        keyboard: false,
        zIndexOffset: 2000,
      }).addTo(map);
      userLayer.current = { dot, range };
    }
    userLayer.current.dot.setLatLng(at);
    userLayer.current.range.setLatLng(at).setRadius(user.accuracy);
    const { dot } = userLayer.current;
    if (userState === "outside") {
      const text = userBubble(userPlace, user.accuracy);
      if (dot.getTooltip()) dot.setTooltipContent(text);
      else dot.bindTooltip(text, { permanent: true, direction: "top", offset: [0, -14], className: "stop-tip user-tip" });
    } else dot.unbindTooltip();
    // The first reading is often rough, so close in as better ones arrive.
    if (centreOnUser.current && user.accuracy < centredAccuracy.current) {
      if (user.accuracy <= SHARP_FIX) centreOnUser.current = false;
      goToUser(map, user);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, user, userState, userPlace]);

  const locate = () => {
    props.onStopFollowing();
    centredAccuracy.current = Infinity;
    centreOnUser.current = !user || user.accuracy > SHARP_FIX;
    if (map && user) goToUser(map, user);
    else props.onLocate();
  };

  useEffect(() => {
    if (showMe > 0) locate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showMe]);

  /** Zooms on the middle of the visible part, not on a point behind the panel. */
  const zoomBy = (step: number) => {
    if (!map) return;
    centreOnUser.current = false;
    const { x, y } = map.getSize();
    const centre = L.point((x + insets.left) / 2, (y - insets.bottom) / 2);
    map.setZoomAround(centre, map.getZoom() + step, { animate: !reducedMotion });
  };

  const showAll = () => {
    props.onStopFollowing();
    centreOnUser.current = false;
    if (!map) return;
    const abroad = map.getMinZoom() < DAVAO_MIN_ZOOM;
    fit(map, toBounds(DAVAO_INITIAL_BOUNDS), !abroad && !reducedMotion);
    if (abroad) {
      map.setMinZoom(DAVAO_MIN_ZOOM);
      map.setMaxBounds(toBounds(MAP_PAN_BOUNDS));
    }
  };

  const button =
    "flex size-11 items-center justify-center bg-white text-ink transition-colors hover:bg-sky hover:text-brand active:bg-rule";

  return (
    <div className="absolute inset-0 bg-[#f5f6f8]" style={{ "--map-inset-bottom": `${insets.bottom}px` } as React.CSSProperties}>
      <div ref={containerRef} className="isolate h-full w-full" role="region" aria-label="Map of Davao City buses" />

      <div className="absolute right-3 top-3 z-10 flex flex-col gap-2.5 sm:right-4 sm:top-4">
        <button
          type="button"
          aria-label="Show where I am"
          title="Show where I am"
          onClick={locate}
          className={`flex size-12 items-center justify-center rounded-2xl shadow-float transition-colors ${
            userState === "on" || userState === "outside" ? "bg-brand text-white hover:bg-brand-deep" : "bg-white text-brand hover:bg-sky"
          }`}
        >
          <LocateFixed className={`size-6 ${userState === "finding" ? "animate-pulse" : ""}`} aria-hidden="true" />
        </button>
        <div className="flex flex-col items-center divide-y divide-rule self-end overflow-hidden rounded-2xl shadow-float">
          <button type="button" className={button} aria-label="Zoom in" onClick={() => zoomBy(1)}>
            <Plus className="size-5" aria-hidden="true" />
          </button>
          <button type="button" className={button} aria-label="Zoom out" onClick={() => zoomBy(-1)}>
            <Minus className="size-5" aria-hidden="true" />
          </button>
          <button type="button" className={button} aria-label="Show all routes" title="Show all routes" onClick={showAll}>
            <Maximize className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {baseFailed && (
        <div role="alert" className="absolute left-1/2 top-4 z-10 flex -translate-x-1/2 items-center gap-3 rounded-full bg-white py-1.5 pl-5 pr-1.5 shadow-float">
          <span className="whitespace-nowrap font-medium">Streets didn’t load</span>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="h-9 rounded-full bg-brand px-4 font-semibold text-white hover:bg-brand-deep">
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
