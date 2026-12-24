import { ChevronRight, Moon, Rotate3d, Sun } from "lucide-react";
import { busLabel } from "@/components/map/liveBuses";
import { LineDiagram } from "@/components/transit/LineDiagram";
import { RoutePlate } from "@/components/transit/RoutePlate";
import { RouteTitle } from "@/components/transit/RouteTitle";
import type { Direction, LiveBus, LiveRoute } from "@/types/live";
import { etaText, type ArrivalsAt } from "@/utils/arrivals";
import { stopsFor } from "@/utils/routeName";
import { computeBusRouteProgress } from "@/utils/routeProgress";
import { PanelHeader } from "./PanelHeader";

interface RoutePanelProps {
  route: LiveRoute;
  direction: Direction;
  /** The service running now, or next. The other tab shows its first trip. */
  activeDirection: Direction;
  buses: LiveBus[];
  arrivalsAt: ArrivalsAt;
  onBack: () => void;
  onRide: () => void;
  onDirectionChange: (direction: Direction) => void;
  onSelectBus: (bus: LiveBus) => void;
  onSelectStop: (code: string) => void;
}

export function RoutePanel(props: RoutePanelProps) {
  const { route, direction, activeDirection, buses, arrivalsAt, onSelectBus, onSelectStop } = props;
  const note = direction === "PM" ? route.pm_note : route.am_note;
  const running = buses.filter((b) => b.route_code === route.code);

  return (
    <div className="flex h-full flex-col short:block short:overflow-y-auto">
      <PanelHeader
        backLabel="All routes"
        onBack={props.onBack}
        title={
          <span className="flex items-center gap-3">
            <RoutePlate route={route} />
            <RouteTitle route={route} direction={direction} className="flex-1 text-lg" />
          </span>
        }
      >
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-full bg-sky p-1" role="group" aria-label="Service">
          {([["AM", "Morning", Sun], ["PM", "Evening", Moon]] as const).map(([option, label, Icon]) => (
            <button
              key={option}
              type="button"
              aria-pressed={direction === option}
              onClick={() => props.onDirectionChange(option)}
              className={`flex h-10 items-center justify-center gap-2 rounded-full font-bold transition-colors ${
                direction === option ? "bg-white text-brand shadow-card" : "text-ink-soft hover:text-ink"
              }`}
            >
              <Icon className="size-4.5" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={props.onRide}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand font-bold text-white transition-colors hover:bg-brand-deep"
        >
          <Rotate3d className="size-5" aria-hidden="true" />
          Ride in 3D
        </button>
      </PanelHeader>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain short:overflow-visible border-t border-rule pb-6 pt-2">
        {running.length > 0 && (
          <ul className="px-2 pb-2" aria-label="Buses on this route">
            {running.map((bus) => {
              const { next } = computeBusRouteProgress(bus, route);
              return (
                <li key={bus.bus_id}>
                  <button
                    type="button"
                    onClick={() => onSelectBus(bus)}
                    className="flex min-h-16 w-full items-center gap-3 rounded-2xl px-2 py-1.5 text-left transition-colors hover:bg-sky"
                  >
                    <img src="/images/bus-marker.webp" alt="" width={56} height={46} className="shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold" translate="no">{busLabel(bus.bus_number)}</span>
                      <span className="block truncate text-sm font-medium text-ink-soft">
                        {next ? next.stop.name : "End of the line"}
                      </span>
                    </span>
                    {next?.etaMin != null && <span className="shrink-0 font-bold tabular-nums text-brand">{next.etaMin} min</span>}
                    <ChevronRight className="size-5 shrink-0 text-ink-soft" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <h2 className="flex items-baseline justify-between px-4 pb-1 pt-2 font-bold">
          Stops
          <span className="text-sm font-medium text-ink-soft">{direction === activeDirection ? "Next bus" : "First bus"}</span>
        </h2>
        {note && <p className="px-4 pb-1 text-sm font-medium text-ink-soft">Some stops are not listed yet.</p>}
        <LineDiagram
          stops={stopsFor(route, direction).map((stop) => {
            const first = arrivalsAt(stop.code, route.code, direction)[0];
            return { stop, eta: etaText(first), live: Boolean(first?.bus) };
          })}
          renderRow={(stop, className, children) => (
            <button type="button" className={className} onClick={() => onSelectStop(stop.code)}>
              {children}
            </button>
          )}
        />
      </div>
    </div>
  );
}
