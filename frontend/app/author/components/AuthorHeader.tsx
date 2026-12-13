"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  ExternalLink,
  LogOut,
  Menu,
  MessageSquare,
  PenLine,
  Search,
  Settings,
  UserCheck,
  UserRound,
} from "lucide-react";
import { useLogout } from "@/app/auth/hooks/useLogout";
import useAuthStore from "@/app/auth/stores/auth.store";
import { GradientButton } from "@/app/components/utils/GradientButton";
import { ThemeToggle } from "@/app/components/utils/ThemeToggle";
import { resolvePublicStorageUrl } from "@/lib/docs/group-icons";
import { useAuthorNotifications, useAuthorProfile } from "../hooks/useAuthorDashboard";

interface AuthorHeaderProps {
  searchQuery: string;
  onSearchChange: (next: string) => void;
  onToggleSidebar: () => void;
}

export function AuthorHeader({
  searchQuery,
  onSearchChange,
  onToggleSidebar,
}: AuthorHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const { logout, isLoggingOut } = useLogout();
  const { profile } = useAuthorProfile();
  const { data: notifications = [] } = useAuthorNotifications(8);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const displayName =
    profile?.display_name || user?.author?.display_name || user?.name || "Author";
  const avatarUrl = resolvePublicStorageUrl(
    profile?.display_picture ?? user?.author?.display_picture,
  );
  const initials = displayName
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pathname !== "/author") {
      const cleaned = searchQuery.trim();
      router.push(
        cleaned
          ? `/author?search=${encodeURIComponent(cleaned)}`
          : "/author",
      );
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-surface/95 px-4 backdrop-blur-md sm:px-6">
      <div className="flex flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground lg:hidden cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>

        <form onSubmit={handleSearchSubmit} className="w-full max-w-md">
          <label className="relative block">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search your posts..."
              aria-label="Search your posts"
              className="w-full rounded-full border border-border bg-background-alt py-2 pr-4 pl-10 text-sm text-foreground placeholder:text-foreground-muted focus:border-primary focus:outline-none"
            />
          </label>
        </form>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <GradientButton
          size="sm"
          href="/author/posts/create"
          leftIcon={<PenLine className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Write Post
        </GradientButton>

        <ThemeToggle />

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotificationsOpen((prev) => !prev);
              setMenuOpen(false);
            }}
            aria-label="Notifications"
            className="relative rounded-full p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground cursor-pointer"
          >
            <Bell className="h-5 w-5" />
            {notifications.length > 0 && (
              <span
                className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary"
                aria-hidden="true"
              />
            )}
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-border bg-surface shadow-xl">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                  Notifications
                </span>
                <span className="text-xs text-foreground-muted">
                  {notifications.length} recent
                </span>
              </div>
              {notifications.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-foreground-muted">
                  You&apos;re all caught up.
                </p>
              ) : (
                <ul className="max-h-80 divide-y divide-border overflow-y-auto">
                  {notifications.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        onClick={() => setNotificationsOpen(false)}
                        className="flex items-start gap-3 px-4 py-3 text-left transition hover:bg-background-alt"
                      >
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                          {item.type === "follower" ? (
                            <UserCheck className="h-3.5 w-3.5" />
                          ) : (
                            <MessageSquare className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-foreground">
                            {item.title}
                          </p>
                          <p className="line-clamp-1 text-xs text-foreground-muted">
                            {item.message}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setMenuOpen((prev) => !prev);
              setNotificationsOpen(false);
            }}
            aria-label="Open author menu"
            className="flex items-center gap-2 rounded-full p-1 transition hover:bg-background-alt cursor-pointer"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-8 w-8 rounded-full border border-border object-cover"
              />
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                {initials || "A"}
              </span>
            )}
            <ChevronDown className="hidden h-4 w-4 text-foreground-muted sm:block" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-border bg-surface shadow-xl">
              <div className="border-b border-border px-4 py-3">
                <p className="truncate text-sm font-semibold text-foreground">
                  {displayName}
                </p>
                {user?.email && (
                  <p className="truncate text-xs text-foreground-muted">
                    {user.email}
                  </p>
                )}
              </div>
              <div className="py-1.5 text-sm">
                <Link
                  href="/author/profile"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-foreground transition hover:bg-background-alt"
                >
                  <UserRound className="h-4 w-4 text-foreground-muted" />
                  <span>Edit Profile</span>
                </Link>
                <Link
                  href="/author/settings"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-foreground transition hover:bg-background-alt"
                >
                  <Settings className="h-4 w-4 text-foreground-muted" />
                  <span>Settings</span>
                </Link>
                <Link
                  href="/blog"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-foreground transition hover:bg-background-alt"
                >
                  <ExternalLink className="h-4 w-4 text-foreground-muted" />
                  <span>Public Blog</span>
                </Link>
                <div className="my-1 border-t border-border" />
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={() => {
                    setMenuOpen(false);
                    logout();
                  }}
                  className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-primary transition hover:bg-primary/10 disabled:opacity-50 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{isLoggingOut ? "Signing out..." : "Sign Out"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
