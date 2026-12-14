import { create } from "zustand";
import type { AuthStore } from "../types/auth.types";
import {
  clearStoredAuth,
  getAuthStorage,
  isAuthUser,
  readStoredAuthUser,
  readStoredRefreshToken,
  REFRESH_TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
  writeStoredAuthUser,
  writeStoredRefreshToken,
} from "../utils/user";

const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  isInitialized: false,

  setSession: (user, accessToken, refreshToken) => {
    if (!isAuthUser(user) || !accessToken || !refreshToken) {
      return;
    }

    writeStoredRefreshToken(refreshToken);
    writeStoredAuthUser(user);

    set({
      user,
      accessToken,
      refreshToken,
      isAuthenticated: true,
      isInitialized: true,
    });
  },

  setInitialized: (isInitialized) => set({ isInitialized }),

  setUser: (user) => {
    if (!isAuthUser(user)) return;
    writeStoredAuthUser(user);
    set({ user });
  },

  setTokens: (accessToken, refreshToken) => {
    if (!accessToken || !refreshToken) return;
    writeStoredRefreshToken(refreshToken);
    set({ accessToken, refreshToken });
  },

  clearAuth: () => {
    clearStoredAuth();
    set({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
    });
  },
}));

let storageSyncBound = false;

/** Keep in-memory Zustand auth state synchronized when another browser tab rotates or clears tokens. */
export function bindAuthStorageSync(): void {
  if (
    storageSyncBound ||
    typeof window === "undefined" ||
    typeof window.addEventListener !== "function"
  ) {
    return;
  }
  storageSyncBound = true;

  window.addEventListener("storage", (event: StorageEvent) => {
    const storage = getAuthStorage();
    if (event.storageArea && storage && event.storageArea !== storage) {
      return;
    }

    if (
      event.key !== null &&
      event.key !== REFRESH_TOKEN_STORAGE_KEY &&
      event.key !== USER_STORAGE_KEY
    ) {
      return;
    }

    const latestRefreshToken = readStoredRefreshToken();
    const latestUser = readStoredAuthUser();
    const current = useAuthStore.getState();

    if (!latestRefreshToken) {
      if (
        current.isAuthenticated ||
        current.accessToken ||
        current.refreshToken ||
        current.user
      ) {
        useAuthStore.setState({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
        });
      }
      return;
    }

    if (event.key === REFRESH_TOKEN_STORAGE_KEY || event.key === null) {
      const userChanged = Boolean(
        current.user && latestUser && current.user.id !== latestUser.id,
      );
      if (current.refreshToken !== latestRefreshToken || userChanged) {
        useAuthStore.setState({
          refreshToken: latestRefreshToken,
          ...(userChanged ? { accessToken: null } : {}),
          ...(latestUser ? { user: latestUser } : {}),
        });
      }
      return;
    }

    if (event.key === USER_STORAGE_KEY && latestUser) {
      const userChanged = Boolean(
        current.user && current.user.id !== latestUser.id,
      );
      useAuthStore.setState({
        user: latestUser,
        refreshToken: latestRefreshToken,
        ...(userChanged ? { accessToken: null } : {}),
        isAuthenticated: true,
      });
    }
  });
}

bindAuthStorageSync();

/**
 * Synchronous getter for use outside React (e.g. Axios interceptors).
 * Never call this inside a component — use the hook instead.
 */
export const getAuthStore = () => useAuthStore.getState();

export default useAuthStore;
