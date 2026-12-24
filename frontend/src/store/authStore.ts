import { create } from "zustand";
import type { User } from "@/types/models";

const STORAGE_KEY = "dcbus_auth_v1";

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: User | null;
  setAuth: (accessToken: string, refreshToken: string, user: User) => void;
  setAccessToken: (accessToken: string) => void;
  setUser: (user: User) => void;
  logout: () => void;
}

function loadInitial(): Pick<AuthState, "accessToken" | "refreshToken" | "user"> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { accessToken: null, refreshToken: null, user: null };
    const parsed = JSON.parse(raw) as Partial<AuthState>;
    return {
      accessToken: parsed.accessToken ?? null,
      refreshToken: parsed.refreshToken ?? null,
      user: parsed.user ?? null,
    };
  } catch {
    return { accessToken: null, refreshToken: null, user: null };
  }
}

function persist(state: Pick<AuthState, "accessToken" | "refreshToken" | "user">) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

const initial = loadInitial();

export const useAuthStore = create<AuthState>((set, get) => ({
  ...initial,
  setAuth: (accessToken, refreshToken, user) => {
    persist({ accessToken, refreshToken, user });
    set({ accessToken, refreshToken, user });
  },
  setAccessToken: (accessToken) => {
    const { refreshToken, user } = get();
    persist({ accessToken, refreshToken, user });
    set({ accessToken });
  },
  setUser: (user) => {
    const { accessToken, refreshToken } = get();
    persist({ accessToken, refreshToken, user });
    set({ user });
  },
  logout: () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    set({ accessToken: null, refreshToken: null, user: null });
  },
}));
