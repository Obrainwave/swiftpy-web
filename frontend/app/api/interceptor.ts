import type { InternalAxiosRequestConfig, AxiosResponse, AxiosError } from "axios";
import apiClient from "./api-client";
import { enrichAxiosError } from "./error";
import useAuthStore from "../auth/stores/auth.store";
import type { ApiResponse, RefreshResponse } from "../auth/types/auth.types";
import { isAuthUser, readStoredAuthUser } from "../auth/utils/user";

// ─── Types ────────────────────────────────────────────────────────────────────

interface QueuedRequest {
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}

// Extend the config type so we can mark a request as already retried.
interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

// ─── Single-flight refresh state ──────────────────────────────────────────────

let isRefreshing = false;
let inFlightRefresh: Promise<RefreshResponse> | null = null;
let failedQueue: QueuedRequest[] = [];

function processQueue(error: unknown, token: string | null): void {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error || token === null) {
      reject(error);
    } else {
      resolve(token);
    }
  });
  failedQueue = [];
}

function rejectApiError(error: unknown): Promise<never> {
  return Promise.reject(enrichAxiosError(error));
}

function getStoredRefreshToken(): string | null {
  const storeToken = useAuthStore.getState().refreshToken;
  if (storeToken) return storeToken;
  if (typeof window === "undefined") return null;
  return localStorage.getItem("swiftpy_refresh_token");
}

/**
 * Refresh the JWT pair with a shared single-flight lock so startup hydration
 * and concurrent interceptor retries never double-consume a rotated refresh token.
 */
export async function refreshAuthSession(
  explicitRefreshToken?: string
): Promise<RefreshResponse> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  const refreshToken = explicitRefreshToken ?? getStoredRefreshToken();
  if (!refreshToken) {
    throw new Error("No refresh token available");
  }

  isRefreshing = true;
  inFlightRefresh = apiClient
    .post<ApiResponse<RefreshResponse>>("/api/auth/refresh", {
      refresh_token: refreshToken,
    })
    .then(({ data: response }) => {
      const payload = response.data;
      const store = useAuthStore.getState();
      const resolvedUser = isAuthUser(payload.user)
        ? payload.user
        : isAuthUser(store.user)
          ? store.user
          : readStoredAuthUser();

      if (resolvedUser) {
        store.setSession(resolvedUser, payload.access_token, payload.refresh_token);
      } else {
        store.setTokens(payload.access_token, payload.refresh_token);
      }

      processQueue(null, payload.access_token);
      return payload;
    })
    .catch((err) => {
      processQueue(err, null);
      throw err;
    })
    .finally(() => {
      isRefreshing = false;
      inFlightRefresh = null;
    });

  return inFlightRefresh;
}

function isAdminClaimDenied(error: AxiosError): boolean {
  if (error.response?.status !== 403) return false;

  const body = error.response.data;
  if (typeof body !== "object" || body === null) return false;

  const responseBody = body as Record<string, unknown>;
  const message = responseBody.message ?? responseBody.detail;
  return (
    typeof message === "string" &&
    message.includes("Administrator access required")
  );
}

// ─── Request interceptor — attach access token ────────────────────────────────

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = useAuthStore.getState().accessToken;
    if (token) {
      config.headers = config.headers ?? {};
      config.headers["Authorization"] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ─── Response interceptor — handle 401 / trigger refresh ─────────────────────

apiClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableConfig | undefined;
    const isAdminPermissionError = isAdminClaimDenied(error);

    // Refresh on expired access tokens and the backend's explicit stale-admin-claim response.
    if (
      !error.response ||
      (error.response.status !== 401 && !isAdminPermissionError) ||
      !originalRequest
    ) {
      return rejectApiError(error);
    }

    // Never retry the refresh endpoint itself — let callers clear session cleanly.
    if (originalRequest.url?.includes("/auth/refresh")) {
      useAuthStore.getState().clearAuth();
      return rejectApiError(error);
    }

    if (!getStoredRefreshToken()) {
      return rejectApiError(error);
    }

    // Prevent retrying the same request more than once.
    if (originalRequest._retry) {
      return rejectApiError(error);
    }

    if (isRefreshing) {
      // Another refresh is already in flight — queue this request.
      originalRequest._retry = true;
      return new Promise<AxiosResponse>((resolve, reject) => {
        failedQueue.push({
          resolve: (newToken: string) => {
            if (originalRequest.headers) {
              originalRequest.headers["Authorization"] = `Bearer ${newToken}`;
            }
            resolve(apiClient(originalRequest));
          },
          reject,
        });
      });
    }

    // Start a new refresh.
    originalRequest._retry = true;

    try {
      const tokens = await refreshAuthSession();

      // Retry the original request.
      if (originalRequest.headers) {
        originalRequest.headers["Authorization"] = `Bearer ${tokens.access_token}`;
      }
      return apiClient(originalRequest);
    } catch (refreshError) {
      useAuthStore.getState().clearAuth();

      if (
        typeof window !== "undefined" &&
        window.location.pathname.startsWith("/admin")
      ) {
        const returnTo = encodeURIComponent(
          `${window.location.pathname}${window.location.search}`
        );
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = `/auth/login?returnTo=${returnTo}`;
      }

      return rejectApiError(refreshError);
    }
  }
);

export default apiClient;
