import { ArrowRight } from "lucide-react";
import type { Direction, LiveRoute } from "@/types/live";
import { routeEnds } from "@/utils/routeName";

/** "Toril → Roxas". Evening trips read the other way round. */
export function RouteTitle({ route, direction = "AM", className = "" }: { route: LiveRoute; direction?: Direction; className?: string }) {
  const { outer, town, via } = routeEnds(route);
  const [from, to] = direction === "PM" ? [town, outer] : [outer, town];
  // "GE Torres (Sandawa)" is known to riders as Sandawa.
  const short = (name: string) => name.match(/\(([^)]+)\)/)?.[1] ?? name;
  return (
    <span className={`block min-w-0 ${className}`}>
      <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 font-bold leading-tight">
        {short(from)}
        <ArrowRight className="size-[0.9em] shrink-0 text-ink-soft" strokeWidth={2.6} aria-label="to" />
        {short(to)}
      </span>
      {via && <span className="block text-sm font-medium text-ink-soft">via {via}</span>}
    </span>
  );
}
