import { CalendarX2, Footprints, MapPin } from "lucide-react";
import { ArrivalRow } from "@/components/transit/ArrivalRow";
import { RoutePlate } from "@/components/transit/RoutePlate";
import type { LiveBus, LiveRoute, LiveStop } from "@/types/live";
import type { Arrival } from "@/utils/arrivals";
import { formatDistance } from "@/utils/geo";
import { PanelHeader } from "./PanelHeader";

const SHOWN = 8;

interface StopPanelProps {
  stop: LiveStop;
  routes: LiveRoute[];
  arrivals: Arrival[];
  /** Metres from the rider, when their location is on. */
  distance: number | null;
  onBack: () => void;
  onSelectBus: (bus: LiveBus) => void;
  onSelectRoute: (code: string) => void;
}

export function StopPanel({ stop, routes, arrivals, distance, onBack, onSelectBus, onSelectRoute }: StopPanelProps) {
  const serving = routes.filter((r) => stop.routes?.includes(r.code));

  return (
    <div className="flex h-full flex-col short:block short:overflow-y-auto">
      <PanelHeader
        backLabel="Back"
        onBack={onBack}
        title={
          <>
            <span className="flex items-center gap-1.5 text-sm font-semibold text-brand">
              <MapPin className="size-4" aria-hidden="true" />
              Bus stop
              {distance !== null && (
                <span className="flex items-center gap-1 text-ink-soft">
                  <Footprints className="ml-1.5 size-4" aria-hidden="true" />
                  {formatDistance(distance)}
                </span>
              )}
            </span>
            <span className="block text-xl font-extrabold leading-6 tracking-[-0.01em]">{stop.name}</span>
          </>
        }
      />

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain short:overflow-visible border-t border-rule px-2 pb-6">
        <h2 className="px-3 pb-1 pt-4 font-bold">Next buses</h2>
        {arrivals.length === 0 ? (
          <p className="flex items-center gap-3 px-3 py-4 font-medium text-ink-soft">
            <CalendarX2 className="size-6" aria-hidden="true" />
            No more buses this service
          </p>
        ) : (
          <ul>
            {arrivals.slice(0, SHOWN).map((arrival) => (
              <li key={arrival.key}>
                <ArrivalRow
                  arrival={arrival}
                  onSelect={() => (arrival.bus ? onSelectBus(arrival.bus) : onSelectRoute(arrival.route.code))}
                />
              </li>
            ))}
          </ul>
        )}

        <h2 className="px-3 pb-2 pt-5 font-bold">Routes here</h2>
        <ul className="flex flex-wrap gap-2 px-3">
          {serving.map((route) => (
            <li key={route.code}>
              <button
                type="button"
                aria-label={`Route ${route.code}, ${route.name}`}
                onClick={() => onSelectRoute(route.code)}
                className="block py-0.5 transition-opacity hover:opacity-80"
              >
                <RoutePlate route={route} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
