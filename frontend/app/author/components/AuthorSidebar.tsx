"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  Clock,
  File,
  FileText,
  HelpCircle,
  PenLine,
  Rocket,
  Settings,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useAuthorDashboard } from "../hooks/useAuthorDashboard";

interface AuthorSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AuthorSidebar({ isOpen, onClose }: AuthorSidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeStatus = searchParams.get("status") ?? "all";
  const { overview } = useAuthorDashboard({ page: 1, perPage: 10 });
  const counts = overview?.counts;

  const isWritePost = pathname === "/author/posts/create";
  const isPostsSection =
    pathname === "/author" ||
    (pathname.startsWith("/author/posts") && !isWritePost);

  const navItems = [
    {
      label: "My Posts",
      href: "/author",
      icon: FileText,
      active: isPostsSection && activeStatus !== "draft" && activeStatus !== "scheduled",
      badge: undefined as number | undefined,
    },
    {
      label: "Write Post",
      href: "/author/posts/create",
      icon: PenLine,
      active: isWritePost,
      badge: undefined as number | undefined,
    },
    {
      label: "Drafts",
      href: "/author?status=draft",
      icon: File,
      active: pathname === "/author" && activeStatus === "draft",
      badge: counts?.draft,
    },
    {
      label: "Scheduled",
      href: "/author?status=scheduled",
      icon: Clock,
      active: pathname === "/author" && activeStatus === "scheduled",
      badge: counts?.scheduled,
    },
    {
      label: "Analytics",
      href: "/author/analytics",
      icon: BarChart3,
      active: pathname.startsWith("/author/analytics"),
      badge: undefined as number | undefined,
    },
    {
      label: "Subscribers",
      href: "/author/followers",
      icon: Users,
      active:
        pathname.startsWith("/author/followers") ||
        pathname.startsWith("/author/subscribers"),
      badge: counts ? overview?.stats?.active_subscribers_count : undefined,
    },
    {
      label: "Settings",
      href: "/author/settings",
      icon: Settings,
      active: pathname.startsWith("/author/settings"),
      badge: undefined as number | undefined,
    },
    {
      label: "Profile",
      href: "/author/profile",
      icon: UserRound,
      active: pathname.startsWith("/author/profile"),
      badge: undefined as number | undefined,
    },
    {
      label: "Help & Support",
      href: "/author/help",
      icon: HelpCircle,
      active: pathname.startsWith("/author/help"),
      badge: undefined as number | undefined,
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-surface px-4 py-5">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <Link
            href="/author"
            onClick={onClose}
            className="flex items-center gap-2.5 font-bold tracking-tight text-foreground"
          >
            <Image
              src="/logos/red-black.png"
              alt="SwiftPY"
              width={120}
              height={40}
              className="h-12 w-auto object-contain dark:hidden"
            />
            <Image
              src="/logos/red-white.png"
              alt="SwiftPY"
              width={120}
              height={32}
              className="h-7 w-auto object-contain hidden dark:block"
            />
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-foreground-muted hover:bg-background-alt hover:text-foreground lg:hidden cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Author Studio navigation" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={onClose}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm transition-colors ${item.active
                  ? "bg-primary/10 font-semibold text-primary"
                  : "font-medium text-foreground-muted hover:bg-background-alt hover:text-foreground"
                  }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span
                    className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${item.active
                      ? "bg-primary text-white"
                      : "bg-background-alt text-foreground-muted border border-border"
                      }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 rounded-2xl border border-primary/15 bg-primary/5 p-4 text-center">
        <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Rocket className="h-4 w-4" aria-hidden="true" />
        </div>
        <h3 className="mt-2.5 text-sm font-bold text-foreground">
          Grow your audience
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
          Share great content, build your brand.
        </p>
        <Link
          href="/author/help"
          onClick={onClose}
          className="mt-3.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
        >
          <span>View Tips</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-border bg-surface lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">
          {sidebarContent}
        </div>
      </aside>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-foreground/30 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] border-r border-border bg-surface shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
