"use client";

import {
  createContext,
  Suspense,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import AuthorGuard from "@/app/auth/components/AuthorGuard";
import { AuthorHeader } from "./components/AuthorHeader";
import { AuthorSidebar } from "./components/AuthorSidebar";

interface AuthorStudioContextValue {
  searchQuery: string;
  setSearchQuery: (value: string) => void;
}

const AuthorStudioContext = createContext<AuthorStudioContextValue>({
  searchQuery: "",
  setSearchQuery: () => undefined,
});

export function useAuthorStudioSearch() {
  return useContext(AuthorStudioContext);
}

const WRITER_ROUTE_RE = /^\/author\/posts\/(create|[^/]+\/edit)\/?$/;

export default function AuthorLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const isWriterRoute = WRITER_ROUTE_RE.test(pathname ?? "");

  return (
    <AuthorGuard>
      <AuthorStudioContext.Provider value={{ searchQuery, setSearchQuery }}>
        {isWriterRoute ? (
          <div className="flex min-h-screen flex-col bg-background text-foreground transition-colors">
            <main className="flex-1">{children}</main>
          </div>
        ) : (
          <div className="flex min-h-screen bg-background-alt text-foreground transition-colors">
            <Suspense fallback={null}>
              <AuthorSidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
              />
            </Suspense>

            <div className="flex min-w-0 flex-1 flex-col">
              <AuthorHeader
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onToggleSidebar={() => setSidebarOpen((open) => !open)}
              />
              <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
            </div>
          </div>
        )}
      </AuthorStudioContext.Provider>
    </AuthorGuard>
  );
}
