import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { LiveMap, type MapInsets } from "@/components/map/LiveMap";
import { shortBusNumber } from "@/components/map/liveBuses";
import type { Direction, LiveBus, LiveRoute, LiveStop, TimetableTrip } from "@/types/live";
import { buildArrivals } from "@/utils/arrivals";
import { metresBetween } from "@/utils/geo";
import { computeBusRouteProgress } from "@/utils/routeProgress";
import { manilaMinuteOfDay } from "@/utils/time";
import { useMediaQuery } from "@/utils/useMediaQuery";
import { useUserLocation } from "@/utils/useUserLocation";
import { useBusTracking } from "@/websocket/useBusTracking";
import { BottomSheet, type SheetSnap } from "./components/BottomSheet";
import { BusPanel } from "./components/BusPanel";
import { NetworkPanel, type CorridorFilter, type NearbyStop } from "./components/NetworkPanel";
import { RoutePanel } from "./components/RoutePanel";
import { ServiceBanner } from "./components/ServiceBanner";
import { StopPanel } from "./components/StopPanel";
import { useLiveMapData } from "./hooks/useLiveMapData";
import { usePreview } from "./hooks/usePreview";

// Three.js and the street-level scene load only when someone opens the ride.
const BusRide = lazy(() => import("@/components/ride/BusRide").then((m) => ({ default: m.BusRide })));

type Selection = Partial<Record<"route" | "dir" | "bus" | "stop" | "ride", string>>;

const NO_ROUTES: LiveRoute[] = [];
const NO_STOPS: LiveStop[] = [];
const NO_TRIPS: TimetableTrip[] = [];
const DESKTOP_PANEL = { width: 384, gap: 16 };
const COMPACT_PANEL = { width: 284, gap: 10 };

export function LiveMapPage() {
  const { metaQuery, timetableQuery, routesQuery, stopsQuery } = useLiveMapData();
  const { buses: tracked, status: feed } = useBusTracking();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  // Same query as the "compact" variant in index.css.
  const isCompact = useMediaQuery("(min-width: 540px) and (max-width: 1023px) and (max-height: 500px)");
  const side = isDesktop ? DESKTOP_PANEL : isCompact ? COMPACT_PANEL : null;
  const { position, state: locationState, start: locate } = useUserLocation();

  const [query, setQuery] = useState("");
  const [corridor, setCorridor] = useState<CorridorFilter>("All");
  const [hoveredRoute, setHoveredRoute] = useState<string | null>(null);
  const [following, setFollowing] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [snap, setSnap] = useState<SheetSnap>("half");
  const [covered, setCovered] = useState(0);

  const meta = metaQuery.data;
  const routes = routesQuery.data?.results ?? NO_ROUTES;
  const stops = stopsQuery.data?.results ?? NO_STOPS;
  const trips = timetableQuery.data?.results ?? NO_TRIPS;
  const inService = meta?.in_service ?? true;
  const activeDirection: Direction = meta?.active_direction ?? "AM";
  const window_ = timetableQuery.data?.windows[activeDirection];

  const preview = usePreview(previewing && !inService && window_ ? window_ : null);
  // A simulated bus that stopped reporting has finished its trip. A real one may just have lost signal.
  const live = useMemo(
    () => tracked.filter((b) => (b.is_demo ? b.status === "live" : b.status !== "offline")),
    [tracked]
  );
  const buses = preview?.buses ?? live;

  // What is selected lives in the URL, so links can be shared and Back works.
  const [params, setParams] = useSearchParams();
  const routeParam = params.get("route");
  const dirParam = params.get("dir");
  const busInLink = params.get("bus");
  const busParam = busInLink && shortBusNumber(busInLink);
  const stopParam = params.get("stop");
  const riding = params.has("ride");

  const bus = buses.find((b) => shortBusNumber(b.bus_number) === busParam) ?? null;
  const stop = stops.find((s) => s.code === stopParam) ?? null;
  const routeCode = bus?.route_code ?? routeParam;
  const route = routes.find((r) => r.code === routeCode) ?? null;
  const direction: Direction =
    bus?.direction ?? (dirParam === "AM" || dirParam === "PM" ? dirParam : activeDirection);

  const progress = useMemo(() => (bus && route ? computeBusRouteProgress(bus, route) : null), [bus, route]);
  const mapRoutes = useMemo(
    () => (corridor === "All" ? routes : routes.filter((r) => r.corridor === corridor)),
    [routes, corridor]
  );
  const previewMinute = preview?.minute ?? null;
  // Recomputed with every bus report, which also keeps the clock fresh.
  const arrivalsAt = useMemo(
    () =>
      buildArrivals({
        routes,
        buses,
        trips,
        direction: activeDirection,
        inService: inService || previewMinute !== null,
        nowMin: previewMinute ?? manilaMinuteOfDay(),
      }),
    [routes, buses, trips, activeDirection, inService, previewMinute]
  );

  const nearby = useMemo<NearbyStop[]>(() => {
    if (!position) return [];
    return stops
      .flatMap((s) =>
        s.lat === null || s.lng === null ? [] : [{ stop: s, distance: metresBetween(position, { lat: s.lat, lng: s.lng }) }]
      )
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 3);
  }, [position, stops]);

  const insets = useMemo<MapInsets>(
    () => (side ? { left: side.width + side.gap, bottom: 0 } : { left: 0, bottom: covered }),
    [side, covered]
  );

  const select = useCallback(
    (next: Selection) => {
      setHoveredRoute(null);
      setFollowing(false);
      setParams(next as Record<string, string>);
      setSnap((s) => (Object.keys(next).length > 0 && s !== "half" ? "half" : s));
    },
    [setParams]
  );

  const selectRoute = (code: string) => select({ route: code });
  const selectBus = (b: LiveBus) => select({ bus: shortBusNumber(b.bus_number), ...(b.route_code && { route: b.route_code }) });
  const selectStop = (code: string) =>
    select({
      ...(route && { route: route.code, dir: direction }),
      ...(bus && { bus: shortBusNumber(bus.bus_number) }),
      stop: code,
    });

  const goUp = useCallback(() => {
    if (stopParam && busParam) select({ route: routeParam ?? "", bus: busParam });
    else if (stopParam && routeParam) select({ route: routeParam, ...(dirParam && { dir: dirParam }) });
    else if (busParam && routeParam) select({ route: routeParam });
    else if (stopParam || busParam || routeParam) select({});
  }, [select, stopParam, busParam, routeParam, dirParam]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !riding) goUp();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goUp, riding]);

  const rideBus = (b: LiveBus) => select({ ...(b.route_code && { route: b.route_code }), bus: shortBusNumber(b.bus_number), ride: "1" });
  const rideRoute = (code: string, dir: Direction) => select({ route: code, dir, ride: "1" });

  const panel = stop ? (
    <StopPanel
      stop={stop}
      routes={routes}
      arrivals={arrivalsAt(stop.code)}
      distance={position && stop.lat !== null && stop.lng !== null ? metresBetween(position, { lat: stop.lat, lng: stop.lng }) : null}
      onBack={goUp}
      onSelectBus={selectBus}
      onSelectRoute={selectRoute}
    />
  ) : bus && route && progress ? (
    <BusPanel
      bus={bus}
      route={route}
      progress={progress}
      following={following}
      onBack={goUp}
      onToggleFollow={() => setFollowing((f) => !f)}
      onRide={() => rideBus(bus)}
      onSelectStop={selectStop}
    />
  ) : route ? (
    <RoutePanel
      route={route}
      direction={direction}
      activeDirection={activeDirection}
      buses={buses}
      arrivalsAt={arrivalsAt}
      onBack={goUp}
      onRide={() => rideRoute(route.code, direction)}
      onDirectionChange={(dir) => setParams({ route: route.code, dir }, { replace: true })}
      onSelectBus={selectBus}
      onSelectStop={selectStop}
    />
  ) : (
    <NetworkPanel
      query={query}
      corridor={corridor}
      direction={activeDirection}
      routes={routes}
      stops={stops}
      buses={buses}
      nearby={nearby}
      locationState={locationState}
      arrivalsAt={arrivalsAt}
      isLoading={routesQuery.isPending}
      isError={routesQuery.isError}
      onRetry={() => void routesQuery.refetch()}
      onLocate={locate}
      onQueryChange={setQuery}
      onCorridorChange={setCorridor}
      onSearchFocus={() => setSnap("full")}
      onHoverRoute={setHoveredRoute}
      onSelectRoute={selectRoute}
      onSelectStop={selectStop}
    />
  );

  const panelKey = stop ? `stop-${stop.code}` : bus ? `bus-${bus.bus_id}` : (route?.code ?? "network");
  const animatedPanel = (
    <div key={panelKey} className="panel-enter h-full">
      {panel}
    </div>
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <SiteHeader />
      <main id="main" className="relative min-h-0 flex-1">
        <LiveMap
          routes={mapRoutes}
          stops={stops}
          buses={buses}
          direction={direction}
          selectedRoute={route}
          selectedBus={bus}
          selectedStop={stop}
          progress={progress}
          hoveredRoute={hoveredRoute}
          following={following}
          arrivalsAt={arrivalsAt}
          user={position}
          userState={locationState}
          insets={insets}
          onLocate={locate}
          onSelectRoute={selectRoute}
          onSelectBus={selectBus}
          onSelectStop={selectStop}
          onClear={goUp}
          onStopFollowing={() => setFollowing(false)}
        />
        {side && (
          <aside
            aria-label="Routes and buses"
            className="absolute z-20 overflow-hidden rounded-3xl bg-paper shadow-float"
            style={{ width: side.width, left: side.gap, top: side.gap, bottom: side.gap }}
          >
            {animatedPanel}
          </aside>
        )}
        {meta && (
          <div className="absolute left-3 top-3 z-10 compact:left-[304px] lg:left-[calc(50%+200px)] lg:top-4 lg:-translate-x-1/2">
            <ServiceBanner
              reconnecting={feed === "reconnecting" && !preview}
              inService={inService}
              running={buses.length}
              previewMinute={previewMinute}
              startsAt={window_?.start ?? 0}
              onTogglePreview={() => setPreviewing((p) => !p)}
            />
          </div>
        )}
        {!side && (
          <BottomSheet snap={snap} onSnapChange={setSnap} onCover={setCovered}>
            {animatedPanel}
          </BottomSheet>
        )}
      </main>
      {riding && route && (
        <Suspense fallback={<div className="fixed inset-0 z-50 bg-brand" role="status" aria-label="Loading 3D ride" />}>
          <BusRide
            // A new route, direction or bus is a new ride.
            key={`${route.code}-${direction}-${busParam ?? "tour"}`}
            route={route}
            direction={direction}
            bus={bus}
            busNumber={busParam}
            onRideRoute={() => rideRoute(route.code, direction)}
            onClose={() => select({ route: route.code, ...(busParam ? { bus: busParam } : { dir: direction }) })}
          />
        </Suspense>
      )}
    </div>
  );
}
