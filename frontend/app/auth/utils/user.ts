import type { AuthUser } from "../types/auth.types";

const USER_STORAGE_KEY = "swiftpy_user";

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

/** Safely read and validate the cached user from localStorage without throwing on corrupt values. */
export function readStoredAuthUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw || raw === "undefined" || raw === "null") return null;
    const parsed: unknown = JSON.parse(raw);
    return isAuthUser(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
