import { CalendarClock } from "lucide-react";
import { RoutePlate } from "@/components/transit/RoutePlate";
import { type Arrival } from "@/utils/arrivals";
import { formatMinuteOfDay } from "@/utils/time";

/** One bus coming to a stop: route, where it goes, and a big arrival time. */
export function ArrivalRow({ arrival, onSelect }: { arrival: Arrival; onSelect: () => void }) {
  const { route, towards, bus, inMin, atMin } = arrival;
  const soon = inMin !== null && inMin < 60;
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex min-h-16 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors hover:bg-sky"
    >
      <RoutePlate route={route} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{towards}</span>
        <span className={`flex items-center gap-1.5 text-sm font-medium ${bus ? "text-live" : "text-ink-soft"}`}>
          {bus ? <span className="live-dot scale-75" aria-hidden="true" /> : <CalendarClock className="size-3.5" aria-hidden="true" />}
          {bus ? "On the way" : "Scheduled"}
        </span>
      </span>
      <span className="shrink-0 text-right leading-none tabular-nums">
        {soon ? (
          <>
            <span className={`text-3xl font-extrabold tracking-[-0.02em] ${bus ? "text-brand" : ""}`}>{inMin}</span>
            <span className="ml-1 font-semibold text-ink-soft">min</span>
          </>
        ) : (
          <span className="text-lg font-bold">{formatMinuteOfDay(atMin)}</span>
        )}
      </span>
    </button>
  );
}
