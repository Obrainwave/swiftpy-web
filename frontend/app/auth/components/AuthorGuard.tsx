"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import useAuthStore from "../stores/auth.store";
import AuthLoading from "./AuthLoading";

interface AuthorGuardProps {
  children: React.ReactNode;
}

/**
 * AuthorGuard — protects /author/** studio routes.
 *
 * Behavior:
 *  - isInitialized false -> loading spinner
 *  - unauthenticated     -> redirect to /auth/login
 *  - non-author          -> redirect to /
 *  - linked author       -> render children
 */
export default function AuthorGuard({ children }: AuthorGuardProps) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isInitialized = useAuthStore((s) => s.isInitialized);
  const isAuthor = Boolean(user?.is_author);

  useEffect(() => {
    if (!isInitialized) return;
    if (!isAuthenticated) {
      router.replace("/auth/login");
      return;
    }
    if (!isAuthor) {
      router.replace("/");
    }
  }, [isAuthenticated, isAuthor, isInitialized, router]);

  if (!isInitialized) return <AuthLoading />;
  if (!isAuthenticated || !isAuthor) return <AuthLoading />;

  return <>{children}</>;
}
