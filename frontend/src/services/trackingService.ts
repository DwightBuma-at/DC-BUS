import { apiClient } from "@/services/api";
import type { BusPosition } from "@/types/models";

export const trackingService = {
  async getLatest(routeCode?: string): Promise<{ count: number; results: BusPosition[] }> {
    const { data } = await apiClient.get<{ count: number; results: BusPosition[] }>(
      "/api/v1/tracking/latest/",
      { params: routeCode ? { route_code: routeCode } : undefined }
    );
    return data;
  },
};
