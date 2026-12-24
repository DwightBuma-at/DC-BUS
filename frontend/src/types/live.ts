export type CoordinateStatus = "verified" | "approximate" | "missing";
export type BusLiveStatus = "live" | "stale" | "offline";
export type Corridor = "South" | "North";
export type Direction = "AM" | "PM";

export interface LiveStop {
  code: string;
  name: string;
  lat: number | null;
  lng: number | null;
  coordinate_status: CoordinateStatus;
  routes?: string[];
}

export interface RouteLineFeature {
  type: "Feature";
  properties: {
    route_code: string;
    direction: Direction;
    distance_m: number;
  };
  geometry: {
    type: "LineString";
    coordinates: [number, number][];
  };
}

export interface LiveRoute {
  code: string;
  corridor: Corridor;
  name: string;
  pattern_status: "incomplete" | "verified";
  service_hours: string;
  am_stops: string[];
  pm_stops: string[];
  am_note: string | null;
  pm_note: string | null;
  has_am_geometry: boolean;
  has_pm_geometry: boolean;
  live_bus_count: number;
  am_stop_details: LiveStop[];
  pm_stop_details: LiveStop[];
  am_geometry: RouteLineFeature | null;
  pm_geometry: RouteLineFeature | null;
}

export interface LiveBus {
  bus_id: number;
  bus_number: string;
  route_code: string | null;
  direction: Direction;
  lat: number;
  lng: number;
  speed_kph: number;
  heading: number;
  recorded_at: string;
  status: BusLiveStatus;
  is_demo: boolean;
}

export interface ServiceMeta {
  demo_mode: boolean;
  in_service: boolean;
  active_direction: Direction;
  service_label: string;
  next_service_label: string;
  data_updated_at: string;
}

export interface TimetableTrip {
  route_code: string;
  bus_number: string;
  direction: Direction;
  /** Minutes after midnight, Manila time. */
  depart_min: number;
  end_min: number;
  stops: { stop_code: string; arrive_min: number }[];
}

export interface Timetable {
  estimated: boolean;
  windows: Record<Direction, { start: number; end: number }>;
  results: TimetableTrip[];
}
