import { Suspense } from "react";
import AuthorDashboardClient from "./AuthorDashboardClient";

export const instant = false;

export default function AuthorDashboardPage() {
  return (
    <Suspense fallback={null}>
      <AuthorDashboardClient />
    </Suspense>
  );
}
