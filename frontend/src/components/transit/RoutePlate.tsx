import type { Corridor } from "@/types/live";

const SIZES = {
  md: "h-10 min-w-14 rounded-xl px-2.5 text-lg",
  lg: "h-14 min-w-20 rounded-2xl px-3.5 text-[1.75rem]",
};

interface RoutePlateProps {
  route: { code: string; corridor: Corridor };
  size?: keyof typeof SIZES;
}

export function RoutePlate({ route, size = "md" }: RoutePlateProps) {
  return (
    <span
      translate="no"
      className={`inline-flex shrink-0 items-center justify-center font-extrabold leading-none tracking-[-0.01em] tabular-nums text-white ${
        route.corridor === "South" ? "bg-brand" : "bg-north"
      } ${SIZES[size]}`}
    >
      <span className="sr-only">Route </span>
      {route.code.replace(/^R/, "")}
    </span>
  );
}
