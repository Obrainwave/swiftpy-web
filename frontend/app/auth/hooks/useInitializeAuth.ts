"use client";

import { useEffect, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { refreshAuthSession } from "../../api/interceptor";
import useAuthStore from "../stores/auth.store";
import { isAuthUser, readStoredAuthUser } from "../utils/user";

export const useInitializeAuth = (): void => {
  const initialized = useRef(false);
  const isInitialized = useAuthStore((s) => s.isInitialized);
  const setSession = useAuthStore((s) => s.setSession);
  const setInitialized = useAuthStore((s) => s.setInitialized);
  const clearAuth = useAuthStore((s) => s.clearAuth);

  const { mutateAsync: refreshSession } = useMutation({
    mutationFn: refreshAuthSession,
  });

  useEffect(() => {
    if (initialized.current || isInitialized) return;
    initialized.current = true;

    const initialize = async (): Promise<void> => {
      try {
        const refreshToken = localStorage.getItem("swiftpy_refresh_token");
        if (!refreshToken) return;

        const cachedUser = readStoredAuthUser();
        const tokens = await refreshSession(refreshToken);
        const user = isAuthUser(tokens.user) ? tokens.user : cachedUser;

        if (!user) throw new Error("Unable to restore the authenticated user.");

        setSession(user, tokens.access_token, tokens.refresh_token);
      } catch {
        clearAuth();
      } finally {
        setInitialized(true);
      }
    };

    void initialize();
  }, [
    clearAuth,
    isInitialized,
    refreshSession,
    setInitialized,
    setSession,
  ]);
};
