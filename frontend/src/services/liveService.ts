import axios from "axios";
import { HOSTED_WITHOUT_BACKEND, scheduleService } from "@/services/scheduleService";
import type { LiveBus, LiveRoute, LiveStop, ServiceMeta, Timetable } from "@/types/live";

const baseURL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "";
const client = axios.create({ baseURL });

const apiService = {
  async getMeta(): Promise<ServiceMeta> {
    const { data } = await client.get<ServiceMeta>("/api/v1/meta/");
    return data;
  },
  async getBoundary(): Promise<GeoJSON.FeatureCollection | null> {
    try {
      const { data } = await client.get<GeoJSON.FeatureCollection>("/api/v1/boundary/");
      return data;
    } catch {
      return null;
    }
  },
  async getRoutes(): Promise<{ count: number; updated_at: string; results: LiveRoute[] }> {
    const { data } = await client.get<{ count: number; updated_at: string; results: LiveRoute[] }>(
      "/api/v1/routes/"
    );
    return data;
  },
  async getRoute(code: string): Promise<LiveRoute> {
    const { data } = await client.get<LiveRoute>(`/api/v1/routes/${encodeURIComponent(code)}/`);
    return data;
  },
  async getStops(): Promise<{ count: number; results: LiveStop[] }> {
    const { data } = await client.get<{ count: number; results: LiveStop[] }>("/api/v1/stops/");
    return data;
  },
  async getTimetable(): Promise<Timetable> {
    const { data } = await client.get<Timetable>("/api/v1/timetable/");
    return data;
  },
  /** Where buses should be at a given minute of the day. */
  async getTimetablePositions(minute: number): Promise<LiveBus[]> {
    const { data } = await client.get<{ results: LiveBus[] }>("/api/v1/timetable/positions/", {
      params: { minute: minute.toFixed(3) },
    });
    return data.results;
  },
  async getLiveBuses(): Promise<{ count: number; demo_mode: boolean; results: LiveBus[] }> {
    const { data } = await client.get<{ count: number; demo_mode: boolean; results: LiveBus[] }>(
      "/api/v1/buses/live/"
    );
    return data;
  },
};

export const liveService = HOSTED_WITHOUT_BACKEND ? { ...apiService, ...scheduleService } : apiService;
