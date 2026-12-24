import { apiClient } from "@/services/api";
import type { PaginatedResponse, Route, Stop } from "@/types/models";

export const transitService = {
  async listRoutes(): Promise<PaginatedResponse<Route>> {
    const { data } = await apiClient.get<PaginatedResponse<Route>>("/api/v1/transit/routes/", {
      params: { page_size: 100 },
    });
    return data;
  },
  async listStops(): Promise<PaginatedResponse<Stop>> {
    const { data } = await apiClient.get<PaginatedResponse<Stop>>("/api/v1/transit/stops/", {
      params: { page_size: 200 },
    });
    return data;
  },
};
