"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import useAuthStore from "@/app/auth/stores/auth.store";
import { getPostLoginRedirectPath } from "@/app/auth/utils/user";

export default function DashboardClient() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isInitialized = useAuthStore((s) => s.isInitialized);

  useEffect(() => {
    if (!isInitialized) return;
    if (!isAuthenticated || !user) {
      router.replace("/auth/login");
      return;
    }
    router.replace(getPostLoginRedirectPath(user));
  }, [isInitialized, isAuthenticated, user, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background text-sm text-foreground-muted">
      Redirecting...
    </div>
  );
}
