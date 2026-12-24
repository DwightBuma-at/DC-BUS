import type { ReactNode } from "react";
import type { LiveStop } from "@/types/live";
import type { StopState } from "@/utils/routeProgress";

export interface DiagramStop {
  stop: LiveStop;
  state?: StopState;
  eta?: string | null;
  /** A bus is on its way, as opposed to a later timetable trip. */
  live?: boolean;
}

interface LineDiagramProps {
  stops: DiagramStop[];
  /** Wraps a mapped stop's row in a button or link. Unmapped stops stay plain text. */
  renderRow: (stop: LiveStop, className: string, children: ReactNode) => ReactNode;
}

/** A blue line with a dot per stop. */
export function LineDiagram({ stops, renderRow }: LineDiagramProps) {
  return (
    <ol className="px-2">
      {stops.map(({ stop, state = "upcoming", eta, live }, i) => {
        const first = i === 0;
        const last = i === stops.length - 1;
        const next = state === "next";
        const passed = state === "passed";

        const row = (
          <>
            <span className="relative w-6 shrink-0 self-stretch" aria-hidden="true">
              {!first && <span className={`absolute left-2.5 top-0 h-1/2 w-1 ${passed || next ? "bg-rule" : "bg-brand"}`} />}
              {!last && <span className={`absolute bottom-0 left-2.5 h-1/2 w-1 ${passed ? "bg-rule" : "bg-brand"}`} />}
              <span
                className={`absolute left-3 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                  next
                    ? "size-5 border-4 border-brand bg-gold"
                    : first || last
                      ? `size-4.5 border-4 bg-white ${passed ? "border-rule" : "border-brand"}`
                      : `size-3 border-[2.5px] bg-white ${passed ? "border-rule" : "border-brand"}`
                }`}
              />
            </span>
            <span
              className={`min-w-0 flex-1 py-2.5 leading-5 ${next || first || last ? "font-bold" : "font-medium"} ${
                passed ? "text-ink-soft" : ""
              }`}
            >
              {stop.name}
              {passed && <span className="sr-only"> (passed)</span>}
              {stop.lat === null && <span className="block text-sm font-medium text-ink-soft">Not on map yet</span>}
            </span>
            {eta && (
              <span className={`shrink-0 whitespace-nowrap tabular-nums ${live ? "font-bold text-brand" : "font-medium text-ink-soft"}`}>
                {eta}
              </span>
            )}
          </>
        );

        const layout = "flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left";
        return (
          <li key={stop.code}>
            {stop.lat !== null ? (
              renderRow(stop, `${layout} transition-colors hover:bg-sky`, row)
            ) : (
              <div className={layout}>{row}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
