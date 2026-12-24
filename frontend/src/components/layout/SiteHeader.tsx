import { useQuery } from "@tanstack/react-query";
import { Clock, Info, Map, Route } from "lucide-react";
import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { liveService } from "@/services/liveService";
import { DavaoScene } from "./DavaoScene";

const LINKS = [
  { to: "/", label: "Map", icon: Map },
  { to: "/routes", label: "Routes", icon: Route },
  { to: "/about", label: "About", icon: Info },
];

function ServiceChip() {
  const { data: meta } = useQuery({
    queryKey: ["live-meta"],
    queryFn: () => liveService.getMeta(),
    refetchInterval: 60_000,
  });
  if (!meta) return null;
  // "PM service resumes today at 4:00 PM" -> "4:00 PM"
  const opens = meta.next_service_label.match(/\d{1,2}:\d{2} [AP]M/)?.[0];
  return (
    <p role="status" className="hidden h-10 items-center gap-2 rounded-full bg-white px-4 font-semibold text-ink shadow-card md:flex">
      {meta.in_service ? (
        <>
          <span className="live-dot text-live" aria-hidden="true" />
          Running now
        </>
      ) : (
        <>
          <Clock className="size-4.5 text-brand" aria-hidden="true" />
          Starts {opens}
        </>
      )}
    </p>
  );
}

/** `children` turns the bar into a tall Davao banner for pages without a map. */
export function SiteHeader({ children }: { children?: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <header className="on-blue relative shrink-0 overflow-hidden bg-linear-to-r from-[#0d4fd6] via-[#1a6aec] to-[#5ea6fb] text-white">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-brand"
      >
        Skip to content
      </a>
      {children ? (
        <>
          <div className="absolute inset-x-0 bottom-0 h-3 bg-[#1c62dc]" />
          <DavaoScene className="absolute bottom-0 right-0 h-auto w-full min-w-[640px] max-w-[1200px]" />
        </>
      ) : (
        <>
          {/* The gulf runs the full width; the city sits at the right end of it. */}
          <div className="absolute inset-x-0 bottom-0 h-[7%] bg-[#1c62dc]" />
          <DavaoScene className="absolute bottom-0 right-0 h-full opacity-30 sm:opacity-100" />
        </>
      )}

      <div className="relative flex h-17 items-center gap-2 px-3 sm:gap-6 sm:px-5 lg:h-20 short:h-14">
        <NavLink to="/" viewTransition translate="no" className="flex shrink-0 items-center gap-2 rounded-xl" aria-label="DC Bus Live, home">
          <span className="flex h-12 w-14 items-center justify-center rounded-2xl bg-white shadow-card">
            <img src="/images/bus-marker.webp" alt="" width={48} height={40} className="header-bus" />
          </span>
          <span className="hidden text-xl font-extrabold tracking-[-0.02em] min-[480px]:block">DC Bus</span>
        </NavLink>

        <nav className="ml-auto flex gap-1 rounded-full bg-[#0a3fae]/45 p-1 sm:ml-0" aria-label="Main">
          {LINKS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              viewTransition
              className={({ isActive }) =>
                `flex h-10 items-center gap-1.5 rounded-full px-3 font-semibold max-[359px]:px-2.5 transition-colors sm:px-4 ${
                  isActive ? "bg-white text-brand" : "text-white hover:bg-white/15"
                }`
              }
            >
              <Icon className="size-4.5 max-[359px]:hidden" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* The map has its own status pill. */}
        {pathname !== "/" && (
          <div className="ml-auto">
            <ServiceChip />
          </div>
        )}
      </div>

      {children && <div className="relative mx-auto max-w-6xl px-4 pb-36 pt-5 sm:px-6 sm:pb-44 sm:pt-8 lg:pb-40">{children}</div>}
    </header>
  );
}
