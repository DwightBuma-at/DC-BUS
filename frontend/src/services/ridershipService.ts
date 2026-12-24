import { apiClient } from "@/services/api";
import type { PaginatedResponse, RidershipRecord, RidershipSummary } from "@/types/models";

export const ridershipService = {
  async listRecords(): Promise<PaginatedResponse<RidershipRecord>> {
    const { data } = await apiClient.get<PaginatedResponse<RidershipRecord>>("/api/v1/ridership/", {
      params: { page_size: 100 },
    });
    return data;
  },
  async getSummary(): Promise<RidershipSummary> {
    const { data } = await apiClient.get<RidershipSummary>("/api/v1/ridership/summary/");
    return data;
  },
};
