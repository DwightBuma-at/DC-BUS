import { apiClient } from "@/services/api";
import type { User } from "@/types/models";

export interface LoginPayload {
  username: string;
  password: string;
}

export interface LoginResponse {
  access: string;
  refresh: string;
  user: User;
}

export const authService = {
  async login(payload: LoginPayload): Promise<LoginResponse> {
    const { data } = await apiClient.post<LoginResponse>("/api/v1/auth/login/", payload);
    return data;
  },
  async me(): Promise<User> {
    const { data } = await apiClient.get<User>("/api/v1/auth/me/");
    return data;
  },
};
