import L from "leaflet";
import { Marker, Popup } from "react-leaflet";
import type { BusPosition } from "@/types/models";
import { formatManilaTime } from "@/utils/time";

function createBusIcon(busNumber: string, status: BusPosition["status"]): L.DivIcon {
  const bg =
    status === "live" ? "#2563eb" : status === "stale" ? "#d97706" : "#64748b";
  return L.divIcon({
    className: "dc-bus-marker",
    html: `<div style="background:${bg};color:#fff;font-weight:700;font-size:11px;padding:3px 7px;border-radius:9999px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);white-space:nowrap;">${busNumber}</div>`,
    iconSize: [68, 24],
    iconAnchor: [34, 12],
  });
}

interface BusMarkerProps {
  bus: BusPosition;
}

export function BusMarker({ bus }: BusMarkerProps) {
  const icon = createBusIcon(bus.bus_number, bus.status);
  return (
    <Marker position={[bus.lat, bus.lng]} icon={icon}>
      <Popup>
        <div className="space-y-1 text-xs">
          <p className="font-bold text-slate-900">
            {bus.bus_number} {bus.route_code ? `• ${bus.route_code}` : ""}
          </p>
          <p className="text-slate-600">
            Status: <span className="font-medium capitalize">{bus.status}</span>
          </p>
          <p className="text-slate-600">Speed: {bus.speed_kph.toFixed(1)} km/h</p>
          <p className="text-slate-600">Updated: {formatManilaTime(bus.recorded_at)} (PHT)</p>
          {bus.is_sample && <p className="text-[10px] text-amber-700">Sample simulated bus</p>}
        </div>
      </Popup>
    </Marker>
  );
}
