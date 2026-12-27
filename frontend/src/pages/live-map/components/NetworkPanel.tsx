import { BusFront, ChevronRight, CloudOff, Footprints, LocateFixed, MapPin, Search, SearchX, X } from "lucide-react";
import { RoutePlate } from "@/components/transit/RoutePlate";
import { RouteTitle } from "@/components/transit/RouteTitle";
import type { Corridor, Direction, LiveBus, LiveRoute, LiveStop } from "@/types/live";
import { etaText, type ArrivalsAt } from "@/utils/arrivals";
import { formatDistance } from "@/utils/geo";
import type { LocationState } from "@/utils/useUserLocation";

export type CorridorFilter = "All" | Corridor;

export interface NearbyStop {
  stop: LiveStop;
  distance: number;
}

interface NetworkPanelProps {
  query: string;
  corridor: CorridorFilter;
  direction: Direction;
  routes: LiveRoute[];
  stops: LiveStop[];
  buses: LiveBus[];
  nearby: NearbyStop[];
  locationState: LocationState;
  /** Where the rider is, when that is not Davao. */
  place: { name: string | null; loading: boolean };
  arrivalsAt: ArrivalsAt;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onLocate: () => void;
  onQueryChange: (value: string) => void;
  onCorridorChange: (value: CorridorFilter) => void;
  onSearchFocus: () => void;
  onHoverRoute: (code: string | null) => void;
  onSelectRoute: (code: string) => void;
  onSelectStop: (code: string) => void;
}

const LOCATION_HELP: Partial<Record<LocationState, string>> = {
  finding: "Finding you…",
  blocked: "Location is blocked in your browser",
  failed: "Can’t find you. Tap to retry",
};

function matchesRoute(route: LiveRoute, q: string): boolean {
  return (
    route.code.toLowerCase().includes(q) ||
    route.name.toLowerCase().includes(q) ||
    [...route.am_stop_details, ...route.pm_stop_details].some((s) => s.name.toLowerCase().includes(q))
  );
}

function StopRow({ stop, detail, eta, onSelect }: { stop: LiveStop; detail: React.ReactNode; eta: string | null; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-2 py-1.5 text-left transition-colors hover:bg-sky"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky text-brand">
        <MapPin className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{stop.name}</span>
        <span className="flex items-center gap-1 text-sm font-medium text-ink-soft">{detail}</span>
      </span>
      {eta && <span className="shrink-0 font-bold tabular-nums text-brand">{eta}</span>}
    </button>
  );
}

export function NetworkPanel(props: NetworkPanelProps) {
  const { query, corridor, buses, nearby, arrivalsAt, locationState, place } = props;
  const q = query.trim().toLowerCase();
  const routes = props.routes.filter((r) => (corridor === "All" || r.corridor === corridor) && (!q || matchesRoute(r, q)));
  const found = q.length >= 2 ? props.stops.filter((s) => s.lat !== null && s.name.toLowerCase().includes(q)).slice(0, 6) : [];

  return (
    <div className="flex h-full flex-col short:block short:overflow-y-auto">
      <h1 className="sr-only">Live bus map</h1>
      <div className="shrink-0 px-4 pb-3 lg:pt-4 compact:pt-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-brand" aria-hidden="true" />
          <input
            type="search"
            name="search"
            autoComplete="off"
            value={query}
            onFocus={props.onSearchFocus}
            onChange={(e) => props.onQueryChange(e.target.value)}
            placeholder="Where to?"
            aria-label="Search routes and stops"
            className="h-12 w-full rounded-full bg-sky pl-12 pr-12 text-base font-medium placeholder:text-ink-soft"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => props.onQueryChange("")}
              className="absolute right-1 top-0.5 flex size-11 items-center justify-center text-ink-soft hover:text-ink"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain short:overflow-visible px-2 pb-4">
        {!q && nearby.length > 0 && (
          <section aria-labelledby="near-you" className="pb-3">
            <h2 id="near-you" className="px-2 pb-1 pt-1 font-bold">Near you</h2>
            <ul>
              {nearby.map(({ stop, distance }) => (
                <li key={stop.code}>
                  <StopRow
                    stop={stop}
                    detail={<><Footprints className="size-3.5" aria-hidden="true" />{formatDistance(distance)}</>}
                    eta={etaText(arrivalsAt(stop.code)[0])}
                    onSelect={() => props.onSelectStop(stop.code)}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}

        {!q && nearby.length === 0 && (
          <button
            type="button"
            onClick={props.onLocate}
            disabled={locationState === "finding"}
            className="mx-2 mb-3 flex min-h-12 w-[calc(100%-1rem)] items-center gap-3 rounded-2xl border border-rule px-4 py-2 text-left font-bold text-brand transition-colors hover:bg-sky"
          >
            <LocateFixed className={`size-5 shrink-0 ${locationState === "finding" ? "animate-pulse" : ""}`} aria-hidden="true" />
            <span aria-live="polite" className="min-w-0">
              {locationState === "outside" ? (
                <>
                  <span className="block leading-snug">{place.name ?? (place.loading ? "Finding place name…" : "Your location")}</span>
                  <span className="block text-sm font-medium text-ink-soft">(outside Davao City)</span>
                </>
              ) : (
                (LOCATION_HELP[locationState] ?? "Find stops near me")
              )}
            </span>
          </button>
        )}

        {found.length > 0 && (
          <section aria-labelledby="stop-results" className="pb-3">
            <h2 id="stop-results" className="px-2 pb-1 font-bold">Stops</h2>
            <ul>
              {found.map((stop) => (
                <li key={stop.code}>
                  <StopRow
                    stop={stop}
                    detail={(stop.routes ?? []).map((code) => code.replace(/^R/, "")).join(" · ")}
                    eta={etaText(arrivalsAt(stop.code)[0])}
                    onSelect={() => props.onSelectStop(stop.code)}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="flex items-center justify-between gap-3 px-2 pb-2">
          <h2 className="font-bold">Routes</h2>
          <div className="flex rounded-full bg-sky p-1" role="group" aria-label="Filter routes by side of the city">
            {(["All", "South", "North"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={corridor === option}
                onClick={() => props.onCorridorChange(option)}
                className={`h-9 rounded-full px-3.5 text-sm font-bold transition-colors ${
                  corridor === option ? "bg-white text-brand shadow-card" : "text-ink-soft hover:text-ink"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        {props.isLoading && (
          <div role="status" aria-label="Loading routes" className="space-y-2 px-2">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="skeleton h-14 rounded-2xl" />
            ))}
          </div>
        )}

        {props.isError && (
          <div role="alert" className="flex flex-col items-center gap-3 px-4 py-8 text-center">
            <CloudOff className="size-10 text-brand" aria-hidden="true" />
            <p className="font-bold">Can’t reach the bus server</p>
            <button type="button" onClick={props.onRetry} className="h-11 rounded-full bg-brand px-6 font-bold text-white transition-colors hover:bg-brand-deep">
              Try again
            </button>
          </div>
        )}

        {!props.isLoading && !props.isError && routes.length === 0 && found.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
            <SearchX className="size-10 text-brand" aria-hidden="true" />
            <p className="font-bold">No match for “{query.trim()}”</p>
            <p className="font-medium text-ink-soft">Try Toril, Mintal or Roxas</p>
          </div>
        )}

        <ul onMouseLeave={() => props.onHoverRoute(null)}>
          {routes.map((route) => {
            const count = buses.filter((b) => b.route_code === route.code).length;
            return (
              <li key={route.code}>
                <button
                  type="button"
                  onMouseEnter={() => props.onHoverRoute(route.code)}
                  onFocus={() => props.onHoverRoute(route.code)}
                  onBlur={() => props.onHoverRoute(null)}
                  onClick={() => props.onSelectRoute(route.code)}
                  className="flex min-h-15 w-full items-center gap-3 rounded-2xl px-2 py-1.5 text-left transition-colors hover:bg-sky"
                >
                  <RoutePlate route={route} />
                  <RouteTitle route={route} direction={props.direction} className="flex-1" />
                  {count > 0 && (
                    <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#e2f6ee] px-2.5 py-1 text-sm font-bold text-[#08704a]">
                      <BusFront className="size-4" aria-hidden="true" />
                      {count}
                      <span className="sr-only">{count === 1 ? "bus running" : "buses running"}</span>
                    </span>
                  )}
                  <ChevronRight className="size-5 shrink-0 text-ink-soft" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
