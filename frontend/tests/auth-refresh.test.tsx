import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError, AxiosHeaders, type AxiosAdapter, type InternalAxiosRequestConfig } from "axios";
import { ensureDomEnvironment } from "./dom-env";

ensureDomEnvironment();

if (typeof globalThis.localStorage === "undefined" && typeof window !== "undefined") {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    writable: true,
    value: window.localStorage,
  });
}

import apiClient, { refreshAuthSession } from "../app/api/interceptor";
import useAuthStore from "../app/auth/stores/auth.store";
import type { AuthUser } from "../app/auth/types/auth.types";
import {
  REFRESH_TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
  readStoredRefreshToken,
} from "../app/auth/utils/user";
import AuthInitializer from "../app/components/AuthInitializer";

const TEST_USER: AuthUser = {
  id: 1,
  name: "Super Admin",
  email: "super@swiftpy.net",
  is_admin: true,
  account_type: "super_admin"
};

const originalAdapter = apiClient.defaults.adapter;
const originalLocksDescriptor = Object.getOwnPropertyDescriptor(
  navigator,
  "locks",
);

let activeRoot: Root | null = null;
let activeContainer: HTMLDivElement | null = null;
let activeQueryClient: QueryClient | null = null;

function createHttpError(
  status: number,
  config: InternalAxiosRequestConfig,
  data: Record<string, unknown>,
): AxiosError {
  return new AxiosError(
    `Request failed with status code ${status}`,
    status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
    config,
    undefined,
    {
      status,
      statusText: String(status),
      headers: {},
      config,
      data,
    },
  );
}

async function renderAuthInitializer(): Promise<void> {
  if (activeRoot) {
    await act(async () => {
      activeRoot?.unmount();
    });
    activeRoot = null;
  }
  activeQueryClient?.clear();
  activeContainer?.remove();
  activeContainer = document.createElement("div");
  document.body.appendChild(activeContainer);
  activeRoot = createRoot(activeContainer);
  activeQueryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  const element: ReactElement = (
    <QueryClientProvider client={activeQueryClient}>
      <AuthInitializer />
    </QueryClientProvider>
  );
  await act(async () => {
    activeRoot?.render(element);
  });
}

beforeEach(() => {
  localStorage.clear();
  useAuthStore.setState({
    user: null,
    accessToken: null,
    refreshToken: null,
    isAuthenticated: false,
    isInitialized: false,
  });
});

afterEach(async () => {
  if (activeRoot) {
    await act(async () => {
      activeRoot?.unmount();
    });
    activeRoot = null;
  }
  activeQueryClient?.clear();
  activeQueryClient = null;
  activeContainer?.remove();
  activeContainer = null;
  apiClient.defaults.adapter = originalAdapter;
  if (originalLocksDescriptor) {
    Object.defineProperty(navigator, "locks", originalLocksDescriptor);
  } else {
    delete (navigator as unknown as { locks?: unknown }).locks;
  }
  localStorage.clear();
  useAuthStore.setState({
    user: null,
    accessToken: null,
    refreshToken: null,
    isAuthenticated: false,
    isInitialized: false,
  });
});

describe("Auth refresh interceptor, cross-tab sync, and startup hydration", () => {
  it("coalesces concurrent 401 responses into a single refresh call and retries both requests", async () => {
    const refreshCalls: string[] = [];
    const seenAuthHeaders: Array<string | undefined> = [];

    const adapter: AxiosAdapter = async (config) => {
      if (config.url === "/api/auth/refresh") {
        const body = JSON.parse(String(config.data)) as { refresh_token: string };
        refreshCalls.push(body.refresh_token);
        const headers = AxiosHeaders.from(config.headers);
        seenAuthHeaders.push(headers.get("Authorization")?.toString());
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            status: true,
            message: "Successfully refreshed tokens",
            data: {
              access_token: "access-2",
              refresh_token: "refresh-2",
              token_type: "Bearer",
              user: TEST_USER,
            },
          },
        };
      }

      const authHeader = AxiosHeaders.from(config.headers).get("Authorization")?.toString();
      if (authHeader === "Bearer access-1") {
        throw createHttpError(401, config, { detail: "Invalid or expired token" });
      }
      return {
        status: 200,
        statusText: "OK",
        headers: {},
        config,
        data: { ok: true, authHeader },
      };
    };

    apiClient.defaults.adapter = adapter;
    useAuthStore.getState().setSession(TEST_USER, "access-1", "refresh-1");

    const [resA, resB] = await Promise.all([
      apiClient.get<{ ok: boolean; authHeader: string }>("/admin/a"),
      apiClient.get<{ ok: boolean; authHeader: string }>("/admin/b"),
    ]);

    assert.deepEqual(refreshCalls, ["refresh-1"]);
    assert.deepEqual(seenAuthHeaders, [undefined]);
    assert.equal(resA.data.authHeader, "Bearer access-2");
    assert.equal(resB.data.authHeader, "Bearer access-2");
    assert.equal(useAuthStore.getState().refreshToken, "refresh-2");
    assert.equal(readStoredRefreshToken(), "refresh-2");
  });

  it("prefers the latest localStorage refresh token over stale in-memory store state", async () => {
    const refreshCalls: string[] = [];

    apiClient.defaults.adapter = async (config) => {
      if (config.url === "/api/auth/refresh") {
        const body = JSON.parse(String(config.data)) as { refresh_token: string };
        refreshCalls.push(body.refresh_token);
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            status: true,
            message: "Successfully refreshed tokens",
            data: {
              access_token: "access-3",
              refresh_token: "refresh-3",
              token_type: "Bearer",
              user: TEST_USER,
            },
          },
        };
      }

      const authHeader = AxiosHeaders.from(config.headers).get("Authorization")?.toString();
      if (authHeader === "Bearer access-1") {
        throw createHttpError(401, config, { detail: "Invalid or expired token" });
      }
      return { status: 200, statusText: "OK", headers: {}, config, data: { ok: true } };
    };

    useAuthStore.getState().setSession(TEST_USER, "access-1", "refresh-1");
    // Simulate another tab having rotated refresh-1 -> refresh-2 in localStorage.
    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, "refresh-2");

    await apiClient.get("/author/dashboard");

    assert.deepEqual(refreshCalls, ["refresh-2"]);
    assert.equal(useAuthStore.getState().refreshToken, "refresh-3");
    assert.equal(readStoredRefreshToken(), "refresh-3");
  });

  it("serializes refresh via Web Locks and picks up rotations made while waiting", async () => {
    const refreshCalls: string[] = [];
    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, "refresh-1");

    Object.defineProperty(navigator, "locks", {
      configurable: true,
      value: {
        request: async <T,>(_name: string, callback: () => Promise<T>): Promise<T> => {
          // Simulate another tab finishing a rotation just before this tab enters the lock.
          localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, "refresh-2");
          return callback();
        },
      },
    });

    apiClient.defaults.adapter = async (config) => {
      const body = JSON.parse(String(config.data)) as { refresh_token: string };
      refreshCalls.push(body.refresh_token);
      return {
        status: 200,
        statusText: "OK",
        headers: {},
        config,
        data: {
          status: true,
          message: "ok",
          data: {
            access_token: "access-3",
            refresh_token: "refresh-3",
            token_type: "Bearer",
            user: TEST_USER,
          },
        },
      };
    };

    const result = await refreshAuthSession("refresh-1");

    assert.deepEqual(refreshCalls, ["refresh-2"]);
    assert.equal(result.refresh_token, "refresh-3");
    assert.equal(readStoredRefreshToken(), "refresh-3");
  });

  it("aborts refresh cleanly without hitting the backend if another tab cleared auth while waiting on the lock", async () => {
    const refreshCalls: string[] = [];
    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, "refresh-1");

    Object.defineProperty(navigator, "locks", {
      configurable: true,
      value: {
        request: async <T,>(_name: string, callback: () => Promise<T>): Promise<T> => {
          localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
          return callback();
        },
      },
    });

    apiClient.defaults.adapter = async (config) => {
      refreshCalls.push(String(config.url));
      throw new Error("Should not call backend when token was cleared");
    };

    await assert.rejects(() => refreshAuthSession("refresh-1"), /No refresh token available/);
    assert.deepEqual(refreshCalls, []);
  });

  it("keeps the persisted refresh token on transient 503 outages during both 401 retry and startup initialization", async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.url === "/api/auth/refresh") {
        throw createHttpError(503, config, { detail: "Authentication service unavailable" });
      }
      throw createHttpError(401, config, { detail: "Invalid or expired token" });
    };

    useAuthStore.getState().setSession(TEST_USER, "access-1", "refresh-1");

    await assert.rejects(() => apiClient.get("/author/profile"), /Authentication service unavailable/);
    assert.equal(readStoredRefreshToken(), "refresh-1");
    assert.equal(useAuthStore.getState().refreshToken, "refresh-1");

    // Reset in-memory store to simulate a fresh page load where startup initialization hits 503.
    useAuthStore.setState({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isInitialized: false,
    });
    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, "refresh-1");
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(TEST_USER));

    await renderAuthInitializer();

    assert.equal(useAuthStore.getState().isInitialized, true);
    assert.equal(useAuthStore.getState().isAuthenticated, false);
    assert.equal(readStoredRefreshToken(), "refresh-1");
  });

  it("clears persisted auth state on terminal 401 refresh rejection", async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.url === "/api/auth/refresh") {
        throw createHttpError(401, config, { detail: "Invalid or expired refresh token." });
      }
      throw createHttpError(401, config, { detail: "Invalid or expired token" });
    };

    useAuthStore.getState().setSession(TEST_USER, "access-1", "refresh-1");

    await assert.rejects(() => apiClient.get("/author/profile"), /Invalid or expired refresh token/);
    assert.equal(readStoredRefreshToken(), null);
    assert.equal(useAuthStore.getState().isAuthenticated, false);
    assert.equal(useAuthStore.getState().refreshToken, null);
  });

  it("synchronizes cross-tab token rotation and logout via storage events", () => {
    useAuthStore.getState().setSession(TEST_USER, "access-1", "refresh-1");

    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, "refresh-2");
    window.dispatchEvent(
      new window.StorageEvent("storage", {
        key: REFRESH_TOKEN_STORAGE_KEY,
        oldValue: "refresh-1",
        newValue: "refresh-2",
      }),
    );

    assert.equal(useAuthStore.getState().refreshToken, "refresh-2");
    assert.equal(useAuthStore.getState().isAuthenticated, true);

    localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
    window.dispatchEvent(
      new window.StorageEvent("storage", {
        key: REFRESH_TOKEN_STORAGE_KEY,
        oldValue: "refresh-2",
        newValue: null,
      }),
    );

    assert.equal(useAuthStore.getState().refreshToken, null);
    assert.equal(useAuthStore.getState().accessToken, null);
    assert.equal(useAuthStore.getState().isAuthenticated, false);
  });
});
