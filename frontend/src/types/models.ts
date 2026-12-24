export type UserRole = "admin" | "dispatcher" | "driver";

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  is_active: boolean;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Bus {
  id: number;
  number: string;
  plate: string;
  capacity: number;
  status: "active" | "maintenance" | "inactive";
  is_sample?: boolean;
  is_demo?: boolean;
  has_device: boolean;
  created_at: string;
  updated_at: string;
}

export interface Driver {
  id: number;
  user: number | null;
  full_name: string;
  license_number: string;
  phone: string;
  status: "active" | "on_leave" | "inactive";
  is_sample?: boolean;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export interface Stop {
  id: number;
  code: string;
  name: string;
  lat: number;
  lng: number;
  barangay: string;
  is_active: boolean;
  is_sample?: boolean;
  is_demo?: boolean;
}

export interface RouteStop {
  id: number;
  route: number;
  stop: number;
  stop_detail: Stop;
  direction: "inbound" | "outbound";
  sequence: number;
}

export interface Route {
  id: number;
  code: string;
  name: string;
  origin: string;
  destination: string;
  service_hours: string;
  color: string;
  path_coordinates: [number, number][];
  is_active: boolean;
  is_sample?: boolean;
  is_demo?: boolean;
  stops: RouteStop[];
}

export interface Trip {
  id: number;
  bus: number;
  bus_number: string;
  route: number;
  route_code: string;
  route_name: string;
  driver: number | null;
  driver_name: string | null;
  status: "scheduled" | "in_progress" | "completed" | "cancelled";
  scheduled_start: string;
  started_at: string | null;
  ended_at: string | null;
  notes: string;
  is_sample?: boolean;
  is_demo?: boolean;
}

export interface RidershipRecord {
  id: number;
  route: number;
  route_code: string;
  route_name: string;
  stop: number;
  stop_name: string;
  date: string;
  hour: number;
  boardings: number;
  alightings: number;
  is_sample?: boolean;
  is_demo?: boolean;
}

export interface RidershipSummary {
  total_boardings: number;
  total_alightings: number;
  by_route: {
    route_code: string;
    route_name: string;
    boardings: number;
    alightings: number;
  }[];
  by_hour: {
    hour: number;
    boardings: number;
    alightings: number;
  }[];
  is_sample?: boolean;
  is_demo?: boolean;
}

export type TrackingStatus = "live" | "stale" | "offline";

export interface BusPosition {
  bus_id: number;
  bus_number: string;
  route_code: string | null;
  lat: number;
  lng: number;
  speed_kph: number;
  heading: number;
  recorded_at: string;
  status: TrackingStatus;
  is_sample?: boolean;
  is_demo?: boolean;
}
