import { useQuery } from "@tanstack/react-query";
import { BusFront, CalendarDays, Map as MapIcon, MapPin, MapPinOff, Moon, Route, Signpost, Sun, Ticket, Timer, type LucideIcon } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { liveService } from "@/services/liveService";

const FACTS: { icon: LucideIcon; title: string; detail: string }[] = [
  { icon: Ticket, title: "Free", detail: "No fare" },
  { icon: CalendarDays, title: "Mon to Sat", detail: "No Sunday trips" },
  { icon: Sun, title: "6 to 10 AM", detail: "Into the city" },
  { icon: Moon, title: "4 to 9 PM", detail: "Back home" },
];

export function AboutPage() {
  const routesQuery = useQuery({ queryKey: ["live-routes"], queryFn: () => liveService.getRoutes() });
  const stopsQuery = useQuery({ queryKey: ["live-stops"], queryFn: () => liveService.getStops() });
  const routeCount = routesQuery.data?.results.length ?? "";
  const stopCount = stopsQuery.data?.results.length ?? "";
  const sources: { icon: LucideIcon; title: string; detail: string }[] = [
    { icon: Route, title: "Real routes", detail: `All ${routeCount} DC Bus routes in our dataset, morning and evening.` },
    { icon: Signpost, title: "Real bus stops", detail: `${stopCount} DC Bus stops, from Toril to Panacan.` },
    { icon: MapIcon, title: "Real map", detail: "Actual Davao City streets, from OpenStreetMap." },
  ];
  const missing = (stopsQuery.data?.results ?? []).filter((s) => s.lat === null).map((s) => s.name);

  const notes: { icon: LucideIcon; text: string }[] = [
    { icon: BusFront, text: "Buses on the map follow the schedule, not GPS." },
    { icon: Timer, text: "Arrival times are estimates. Traffic can change them." },
    { icon: MapPin, text: "Stops are placed by landmark, so look for the sign nearby." },
    ...(missing.length ? [{ icon: MapPinOff, text: `Not on the map yet: ${missing.join(", ")}.` }] : []),
  ];

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader>
        <h1 className="max-w-xl text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-5xl">Know when your bus arrives</h1>
        <p className="mt-2 text-lg font-medium">Real routes, real stops, real map</p>
      </SiteHeader>
      <main id="main" className="relative mx-auto -mt-10 w-full max-w-6xl flex-1 px-4 pb-16 sm:px-6">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-6 rounded-3xl bg-white p-6 shadow-card lg:grid-cols-4 lg:p-8">
          {FACTS.map(({ icon: Icon, title, detail }) => (
            <div key={title} className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-sky text-brand">
                <Icon className="size-6" aria-hidden="true" />
              </span>
              <div>
                <dt className="text-lg font-extrabold leading-6">{title}</dt>
                <dd className="font-medium text-ink-soft">{detail}</dd>
              </div>
            </div>
          ))}
        </dl>

        <section aria-labelledby="real-data" className="mt-10">
          <h2 id="real-data" className="text-2xl font-extrabold tracking-[-0.01em]">Built on real Davao data</h2>
          <ul className="mt-4 grid gap-4 md:grid-cols-3">
            {sources.map(({ icon: Icon, title, detail }) => (
              <li key={title} className="rounded-3xl bg-white p-6 shadow-card">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-brand text-white">
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-extrabold leading-6">{title}</h3>
                <p className="mt-1 font-medium text-ink-soft">{detail}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="good-to-know" className="mt-10">
          <h2 id="good-to-know" className="text-2xl font-extrabold tracking-[-0.01em]">Good to know</h2>
          <ul className="mt-4 space-y-4">
            {notes.map(({ icon: Icon, text }) => (
              <li key={text} className="flex max-w-2xl gap-3 text-lg font-medium leading-7">
                <Icon className="mt-0.5 size-6 shrink-0 text-brand" aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        </section>

        <p className="mt-10 max-w-2xl text-sm font-medium text-ink-soft">
          Independent project, not run by the City Government of Davao. Maps by OpenFreeMap and OpenStreetMap contributors. Road routes by OSRM.
        </p>
      </main>
    </div>
  );
}
