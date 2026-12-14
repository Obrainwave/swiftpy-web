import type { AuthUser } from "../types/auth.types";

export const USER_STORAGE_KEY = "swiftpy_user";
export const REFRESH_TOKEN_STORAGE_KEY = "swiftpy_refresh_token";

export function getAuthStorage(): Storage | null {
  try {
    if (typeof localStorage !== "undefined") {
      return localStorage;
    }
    if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function isAdminUser(user: AuthUser | null | undefined): boolean {
  return Boolean(user?.is_admin);
}

export function isAuthorUser(user: AuthUser | null | undefined): boolean {
  return Boolean(user?.is_author);
}

export function getPostLoginRedirectPath(
  user: AuthUser | null | undefined,
): string {
  if (isAdminUser(user)) {
    return "/admin";
  }
  if (isAuthorUser(user)) {
    return "/author";
  }
  return "/";
}

/** Type guard ensuring a parsed object matches the minimum AuthUser contract. */
export function isAuthUser(value: unknown): value is AuthUser {
  if (typeof value !== "object" || value === null) return false;

  const user = value as Record<string, unknown>;
  return (
    typeof user.id === "number" &&
    typeof user.name === "string" &&
    typeof user.email === "string" &&
    typeof user.is_admin === "boolean"
  );
}

/** Safely read the persisted refresh token from localStorage. */
export function readStoredRefreshToken(): string | null {
  const storage = getAuthStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(REFRESH_TOKEN_STORAGE_KEY);
    if (!raw || raw === "undefined" || raw === "null") return null;
    return raw;
  } catch {
    return null;
  }
}

export function writeStoredRefreshToken(refreshToken: string): void {
  const storage = getAuthStorage();
  if (!storage) return;
  try {
    storage.setItem(REFRESH_TOKEN_STORAGE_KEY, refreshToken);
  } catch {
    // Ignore storage quota/privacy mode failures.
  }
}

export function writeStoredAuthUser(user: AuthUser): void {
  const storage = getAuthStorage();
  if (!storage) return;
  try {
    storage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage quota/privacy mode failures.
  }
}

export function clearStoredAuth(): void {
  const storage = getAuthStorage();
  if (!storage) return;
  try {
    storage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
    storage.removeItem(USER_STORAGE_KEY);
  } catch {
    // Ignore storage access failures.
  }
}

/** Safely read and validate the cached user from localStorage without throwing on corrupt values. */
export function readStoredAuthUser(): AuthUser | null {
  const storage = getAuthStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(USER_STORAGE_KEY);
    if (!raw || raw === "undefined" || raw === "null") return null;
    const parsed: unknown = JSON.parse(raw);
    return isAuthUser(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
