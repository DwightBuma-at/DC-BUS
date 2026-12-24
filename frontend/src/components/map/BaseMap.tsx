import type { ReactNode } from "react";
import { MapContainer, TileLayer } from "react-leaflet";
import { DAVAO_CENTER, DAVAO_DEFAULT_ZOOM } from "@/constants/davao";

interface BaseMapProps {
  center?: [number, number];
  zoom?: number;
  className?: string;
  children?: ReactNode;
}

export function BaseMap({
  center = DAVAO_CENTER,
  zoom = DAVAO_DEFAULT_ZOOM,
  className = "h-96 w-full rounded-xl",
  children,
}: BaseMapProps) {
  return (
    <MapContainer center={center} zoom={zoom} className={className} scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {children}
    </MapContainer>
  );
}
