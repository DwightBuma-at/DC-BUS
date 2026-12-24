import { apiClient } from "@/services/api";
import type { PaginatedResponse, Trip } from "@/types/models";

export const tripsService = {
  async listTrips(params?: { status?: string; route?: number }): Promise<PaginatedResponse<Trip>> {
    const { data } = await apiClient.get<PaginatedResponse<Trip>>("/api/v1/trips/", {
      params: { page_size: 100, ...params },
    });
    return data;
  },
};
