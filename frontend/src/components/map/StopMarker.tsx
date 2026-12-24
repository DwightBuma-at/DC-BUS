import { CircleMarker, Popup } from "react-leaflet";
import type { Stop } from "@/types/models";

interface StopMarkerProps {
  stop: Stop;
}

export function StopMarker({ stop }: StopMarkerProps) {
  return (
    <CircleMarker
      center={[stop.lat, stop.lng]}
      radius={5}
      pathOptions={{ color: "#0f172a", fillColor: "#ffffff", fillOpacity: 1, weight: 2 }}
    >
      <Popup>
        <div className="text-xs">
          <p className="font-semibold text-slate-900">{stop.name}</p>
          <p className="text-slate-500">
            {stop.code} {stop.barangay ? `• ${stop.barangay}` : ""}
          </p>
          {stop.is_sample && <p className="text-[10px] text-amber-700">Sample coordinates</p>}
        </div>
      </Popup>
    </CircleMarker>
  );
}
