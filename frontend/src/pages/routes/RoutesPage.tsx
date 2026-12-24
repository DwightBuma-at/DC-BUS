import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight, CloudOff, MapPin, Map as MapIcon, Moon, Sun } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { LineDiagram } from "@/components/transit/LineDiagram";
import { RoutePlate } from "@/components/transit/RoutePlate";
import { RouteTitle } from "@/components/transit/RouteTitle";
import { liveService } from "@/services/liveService";
import type { LiveRoute, ServiceMeta, TimetableTrip } from "@/types/live";
import { directionEnd, stopsFor } from "@/utils/routeName";
import { buildArrivals, etaText } from "@/utils/arrivals";
import { formatMinuteOfDay, manilaMinuteOfDay } from "@/utils/time";

const SERVICES = [
  { direction: "AM", label: "Morning", icon: Sun },
  { direction: "PM", label: "Evening", icon: Moon },
] as const;

const retryWhileFailing = (q: { state: { status: string } }) => (q.state.status === "error" ? 5_000 : false);

export function RoutesPage() {
  const { code } = useParams();
  const routesQuery = useQuery({
    queryKey: ["live-routes"],
    queryFn: () => liveService.getRoutes(),
    refetchInterval: retryWhileFailing,
  });
  const timetableQuery = useQuery({
    queryKey: ["timetable"],
    queryFn: () => liveService.getTimetable(),
    staleTime: Infinity,
    refetchInterval: retryWhileFailing,
  });

  const metaQuery = useQuery({ queryKey: ["live-meta"], queryFn: () => liveService.getMeta(), refetchInterval: 60_000 });

  const routes = routesQuery.data?.results ?? [];
  const route = code ? routes.find((r) => r.code.toUpperCase() === code.toUpperCase()) : undefined;

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader>
        {code ? (
          <div>
            <Link to="/routes" viewTransition className="-ml-2 flex h-11 w-fit items-center gap-2 rounded-full px-2 font-bold hover:bg-white/15">
              <ArrowLeft className="size-5" aria-hidden="true" />
              All routes
            </Link>
            <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.02em] sm:text-5xl">
              {route ? `Route ${route.code.replace(/^R/, "")}` : routesQuery.isSuccess ? "Route not found" : "Route"}
            </h1>
          </div>
        ) : (
          <>
            <h1 className="text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">Find your route</h1>
            <p className="mt-2 text-lg font-medium">Free rides, Monday to Saturday</p>
          </>
        )}
      </SiteHeader>

      <main id="main" className="relative mx-auto -mt-10 w-full max-w-6xl flex-1 px-4 pb-16 sm:px-6">
        {routesQuery.isPending && (
          <div role="status" aria-label="Loading routes" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} className="skeleton h-28 rounded-3xl" />
            ))}
          </div>
        )}
        {routesQuery.isError && (
          <div role="alert" className="flex flex-col items-center gap-3 rounded-3xl bg-white p-10 text-center shadow-card">
            <CloudOff className="size-10 text-brand" aria-hidden="true" />
            <p className="text-lg font-bold">Can’t reach the bus server</p>
            <p className="font-medium text-ink-soft">Trying again…</p>
          </div>
        )}

        {!code &&
          (["South", "North"] as const).map((corridor) => {
            const group = routes.filter((r) => r.corridor === corridor);
            if (group.length === 0) return null;
            return (
              <section key={corridor} className="mb-10 rounded-3xl bg-white p-4 shadow-card sm:p-6" aria-labelledby={`${corridor}-routes`}>
                <h2 id={`${corridor}-routes`} className="px-2 pb-3 text-xl font-extrabold">{corridor}</h2>
                <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {group.map((r) => (
                    <li key={r.code}>
                      <Link
                        to={`/routes/${r.code}`}
                        viewTransition
                        className="flex h-full min-h-20 items-center gap-4 rounded-2xl border border-rule px-4 py-3 transition-colors hover:border-brand hover:bg-sky"
                      >
                        <RoutePlate route={r} />
                        <span className="min-w-0 flex-1">
                          <RouteTitle route={r} className="text-lg" />
                          <span className="mt-0.5 flex items-center gap-1 text-sm font-medium text-ink-soft">
                            <MapPin className="size-3.5" aria-hidden="true" />
                            {new Set([...r.am_stops, ...r.pm_stops]).size} stops
                          </span>
                        </span>
                        <ChevronRight className="size-5 shrink-0 text-ink-soft" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}

        {route && <RouteDetail route={route} meta={metaQuery.data} trips={(timetableQuery.data?.results ?? []).filter((t) => t.route_code === route.code)} />}
      </main>
    </div>
  );
}

function RouteDetail({ route, trips, meta }: { route: LiveRoute; trips: TimetableTrip[]; meta?: ServiceMeta }) {
  const active = meta?.active_direction ?? "AM";
  // Timetable only: this page does not follow live buses, the map does.
  const arrivalsAt = buildArrivals({
    routes: [route],
    buses: [],
    trips,
    direction: active,
    inService: meta?.in_service ?? false,
    nowMin: manilaMinuteOfDay(),
  });
  return (
    <article>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-5 shadow-card sm:p-6">
        <div className="flex items-center gap-4">
          <RoutePlate route={route} size="lg" />
          <RouteTitle route={route} className="text-xl sm:text-2xl" />
        </div>
        <Link
          to={`/?route=${route.code}`}
          viewTransition
          className="flex h-12 items-center gap-2 rounded-full bg-brand px-6 font-bold text-white transition-colors hover:bg-brand-deep"
        >
          <MapIcon className="size-5" aria-hidden="true" />
          Open map
        </Link>
      </div>

      <div className="mt-5 grid items-start gap-5 md:grid-cols-2">
        {SERVICES.map(({ direction, label, icon: Icon }) => {
          const own = trips.filter((t) => t.direction === direction);
          const note = direction === "PM" ? route.pm_note : route.am_note;
          return (
            <section key={direction} aria-label={label} className="rounded-3xl bg-white pb-5 shadow-card">
              <div className="p-5 pb-3 sm:px-6">
                <h2 className="flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-2xl bg-sky text-brand">
                    <Icon className="size-5.5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-ink-soft">{label}</span>
                    <span className="block text-lg font-extrabold leading-5">To {directionEnd(route, direction)}</span>
                  </span>
                </h2>
                {own.length > 0 && (
                  <>
                    <h3 className="mt-4 text-sm font-semibold text-ink-soft">Leaves around</h3>
                    <ul className="mt-1.5 flex flex-wrap gap-2">
                      {own.map((t) => (
                        <li key={`${t.bus_number}-${t.depart_min}`} className="rounded-full bg-sky px-3 py-1.5 text-sm font-bold tabular-nums text-brand-deep">
                          {formatMinuteOfDay(t.depart_min)}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {note && <p className="mt-3 text-sm font-medium text-ink-soft">Some stops are not listed yet.</p>}
              </div>
              <h3 className="flex justify-between px-5 pb-1 text-sm font-semibold text-ink-soft sm:px-6">
                Stops
                <span>{direction === active ? "Next bus" : "First bus"}</span>
              </h3>
              <div className="sm:px-2">
                <LineDiagram
                  stops={stopsFor(route, direction).map((stop) => ({
                    stop,
                    eta: etaText(arrivalsAt(stop.code, route.code, direction)[0]),
                  }))}
                  renderRow={(stop, className, children) => (
                    <Link
                      className={className}
                      to={`/?route=${route.code}&dir=${direction}&stop=${encodeURIComponent(stop.code)}`}
                      viewTransition
                    >
                      {children}
                    </Link>
                  )}
                />
              </div>
            </section>
          );
        })}
      </div>
    </article>
  );
}
