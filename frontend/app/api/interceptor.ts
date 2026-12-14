import axios, {
  type InternalAxiosRequestConfig,
  type AxiosResponse,
  type AxiosError,
} from "axios";
import apiClient from "./api-client";
import { enrichAxiosError } from "./error";
import useAuthStore from "../auth/stores/auth.store";
import type { ApiResponse, RefreshResponse } from "../auth/types/auth.types";
import {
  getAuthStorage,
  isAuthUser,
  readStoredAuthUser,
  readStoredRefreshToken,
} from "../auth/utils/user";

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

const REFRESH_LOCK_NAME = "swiftpy_auth_refresh";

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

function getErrorStatus(error: unknown): number | undefined {
  if (axios.isAxiosError(error)) {
    return error.response?.status;
  }
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (error as { response?: { status?: unknown } }).response;
    return typeof response?.status === "number" ? response.status : undefined;
  }
  return undefined;
}

/**
 * Return true only when the refresh token is definitively rejected or absent,
 * preserving the stored refresh token across transient 5xx/network outages.
 */
export function isTerminalRefreshFailure(error: unknown): boolean {
  if (error instanceof Error && error.message === "No refresh token available") {
    return true;
  }
  const status = getErrorStatus(error);
  return status === 400 || status === 401 || status === 403 || status === 422;
}

function getStoredRefreshToken(): string | null {
  // Always prefer localStorage so rotations or logouts from another tab take effect immediately.
  if (getAuthStorage()) {
    return readStoredRefreshToken();
  }
  return useAuthStore.getState().refreshToken;
}

async function withCrossTabRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.locks?.request === "function"
  ) {
    return navigator.locks.request(REFRESH_LOCK_NAME, task);
  }
  return task();
}

/**
 * Refresh the JWT pair with both an in-tab single-flight promise and a cross-tab
 * Web Lock so startup hydration, concurrent 401 retries, and multiple browser tabs
 * never double-consume a rotated refresh token.
 */
export async function refreshAuthSession(
  explicitRefreshToken?: string
): Promise<RefreshResponse> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  const hadStorageTokenBeforeLock = Boolean(readStoredRefreshToken());

  isRefreshing = true;
  inFlightRefresh = withCrossTabRefreshLock(async () => {
    const latestStoredToken = getStoredRefreshToken();
    const refreshToken =
      latestStoredToken ??
      (hadStorageTokenBeforeLock ? null : (explicitRefreshToken ?? null));

    if (!refreshToken) {
      throw new Error("No refresh token available");
    }

    const { data: response } = await apiClient.post<ApiResponse<RefreshResponse>>(
      "/api/auth/refresh",
      {
        refresh_token: refreshToken,
      }
    );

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

    return payload;
  })
    .then((payload) => {
      processQueue(null, payload.access_token);
      return payload;
    })
    .catch((err) => {
      const enriched = enrichAxiosError(err);
      processQueue(enriched, null);
      throw enriched;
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
    if (config.url?.includes("/auth/refresh")) {
      return config;
    }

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

    // Never retry the refresh endpoint itself — clear session only on terminal auth failures.
    if (originalRequest.url?.includes("/auth/refresh")) {
      if (isTerminalRefreshFailure(error)) {
        useAuthStore.getState().clearAuth();
      }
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
      if (isTerminalRefreshFailure(refreshError)) {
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
      }

      return rejectApiError(refreshError);
    }
  }
);

export default apiClient;
