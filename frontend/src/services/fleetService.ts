import { apiClient } from "@/services/api";
import type { Bus, Driver, PaginatedResponse } from "@/types/models";

export const fleetService = {
  async listBuses(params?: { status?: string; search?: string }): Promise<PaginatedResponse<Bus>> {
    const { data } = await apiClient.get<PaginatedResponse<Bus>>("/api/v1/fleet/buses/", { params });
    return data;
  },
  async createBus(payload: Pick<Bus, "number" | "plate" | "capacity" | "status">): Promise<Bus> {
    const { data } = await apiClient.post<Bus>("/api/v1/fleet/buses/", payload);
    return data;
  },
  async listDrivers(params?: { status?: string; search?: string }): Promise<PaginatedResponse<Driver>> {
    const { data } = await apiClient.get<PaginatedResponse<Driver>>("/api/v1/fleet/drivers/", { params });
    return data;
  },
  async createDriver(
    payload: Pick<Driver, "full_name" | "license_number" | "phone" | "status">
  ): Promise<Driver> {
    const { data } = await apiClient.post<Driver>("/api/v1/fleet/drivers/", payload);
    return data;
  },
};
