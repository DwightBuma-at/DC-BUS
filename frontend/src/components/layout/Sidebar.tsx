import { NavLink } from "react-router-dom";
import {
  BarChart3,
  Bus,
  CalendarClock,
  Globe,
  LayoutDashboard,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Settings,
  Users,
  X,
} from "lucide-react";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/live-tracking", label: "Live Tracking", icon: Navigation },
  { to: "/buses", label: "Buses", icon: Bus },
  { to: "/routes", label: "Routes", icon: RouteIcon },
  { to: "/stops", label: "Stops", icon: MapPin },
  { to: "/trips", label: "Trips", icon: CalendarClock },
  { to: "/drivers", label: "Drivers", icon: Users },
  { to: "/ridership", label: "Ridership", icon: BarChart3 },
  { to: "/settings", label: "Settings", icon: Settings },
];

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-slate-900 text-slate-100 transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Bus className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold tracking-tight text-white">DC Bus</p>
              <p className="text-[11px] text-slate-400">Davao Interim Bus</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? "bg-blue-600 text-white"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-800 p-3">
          <NavLink
            to="/public"
            onClick={onClose}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <Globe className="h-4 w-4 text-emerald-400" />
            <span>Public Commuter Map</span>
          </NavLink>
        </div>
      </aside>
    </>
  );
}
