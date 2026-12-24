import { Gauge, LocateFixed, LocateOff, Rotate3d } from "lucide-react";
import { busLabel } from "@/components/map/liveBuses";
import { LineDiagram } from "@/components/transit/LineDiagram";
import { RoutePlate } from "@/components/transit/RoutePlate";
import { RouteTitle } from "@/components/transit/RouteTitle";
import type { LiveBus, LiveRoute } from "@/types/live";
import type { RouteProgressResult } from "@/utils/routeProgress";
import { PanelHeader } from "./PanelHeader";

interface BusPanelProps {
  bus: LiveBus;
  route: LiveRoute;
  progress: RouteProgressResult;
  following: boolean;
  onBack: () => void;
  onToggleFollow: () => void;
  onRide: () => void;
  onSelectStop: (code: string) => void;
}

export function BusPanel({ bus, route, progress, following, onBack, onToggleFollow, onRide, onSelectStop }: BusPanelProps) {
  const { next, timeline } = progress;
  const FollowIcon = following ? LocateOff : LocateFixed;

  return (
    <div className="flex h-full flex-col short:block short:overflow-y-auto">
      <PanelHeader
        backLabel="Back to route"
        onBack={onBack}
        title={
          <span className="flex items-center gap-3">
            <RoutePlate route={route} />
            <RouteTitle route={route} direction={bus.direction} className="text-lg" />
          </span>
        }
      >
        <div className="mt-4 rounded-2xl bg-linear-to-br from-[#0d4fd6] to-[#3d8df6] p-4 text-white">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white/90">Next stop</p>
              <p className="text-lg font-extrabold leading-6">{next?.stop.name ?? "End of the line"}</p>
              {next?.etaMin != null && (
                <p className="mt-1 leading-none tabular-nums">
                  <span className="text-4xl font-extrabold tracking-[-0.03em]">{next.etaMin}</span>
                  <span className="ml-1.5 text-lg font-semibold">min</span>
                </p>
              )}
            </div>
            <img src="/images/bus.webp" alt="" width={640} height={527} className="h-auto w-28 shrink-0" />
          </div>
          <div className="on-blue mt-3 flex items-center justify-between gap-2">
            <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold" translate="no">
              {busLabel(bus.bus_number)}
              <Gauge className="ml-1 size-4" aria-hidden="true" />
              {bus.speed_kph < 1 ? "Stopped" : `${Math.round(bus.speed_kph)} km/h`}
            </p>
            <button
              type="button"
              onClick={onRide}
              aria-label="Ride along in 3D"
              className="ml-auto flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-white/20 px-3.5 font-bold transition-colors hover:bg-white/30"
            >
              <Rotate3d className="size-5" aria-hidden="true" />
              3D
            </button>
            <button
              type="button"
              aria-pressed={following}
              onClick={onToggleFollow}
              className={`flex h-11 shrink-0 items-center gap-2 rounded-full px-4 font-bold transition-colors ${
                following ? "bg-gold text-ink hover:bg-[#ffd766]" : "bg-white text-brand hover:bg-sky"
              }`}
            >
              <FollowIcon className="size-4.5" aria-hidden="true" />
              {following ? "Following" : "Follow"}
            </button>
          </div>
        </div>
      </PanelHeader>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain short:overflow-visible border-t border-rule pb-6 pt-2">
        <h2 className="sr-only">Stops and arrival times</h2>
        <LineDiagram
          stops={timeline.filter((t) => t.state !== "passed").map((t) => ({ stop: t.stop, state: t.state, eta: t.etaMin === null ? null : `${t.etaMin} min`, live: t.state === "next" }))}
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
