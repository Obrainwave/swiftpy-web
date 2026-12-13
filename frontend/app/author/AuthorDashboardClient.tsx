"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Bookmark,
  Calendar,
  CheckCircle2,
  Eye,
  FileText,
  Globe,
  Heart,
  MessageCircle,
  MoreVertical,
  PenLine,
  Pencil,
  Rss,
  SquarePen,
  Trash2,
  Users,
} from "lucide-react";
import { PaginationBar } from "@/app/components/utils/PaginationBar";
import { resolvePublicStorageUrl } from "@/lib/docs/group-icons";
import { isSafeUrl } from "@/lib/editor/sanitize";
import {
  AuthorStatusPill,
  DocsError,
  formatAuthorPostDate,
  formatCompactCount,
  inputClassName,
} from "./components/AuthorUi";
import { useAuthorDashboard } from "./hooks/useAuthorDashboard";
import { useAuthorStudioSearch } from "./layout";
import type { AuthorSortOption } from "./types/author-dashboard.type";

const TABS: Array<{ key: "all" | "published" | "draft" | "scheduled"; label: string }> = [
  { key: "all", label: "All" },
  { key: "published", label: "Published" },
  { key: "draft", label: "Drafts" },
  { key: "scheduled", label: "Scheduled" },
];

function LinkedInIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.55v-2.16c-3.2.7-3.87-1.37-3.87-1.37-.53-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.16 1.18a10.97 10.97 0 0 1 5.76 0c2.19-1.49 3.16-1.18 3.16-1.18.62 1.59.23 2.76.11 3.05.74.81 1.18 1.83 1.18 3.09 0 4.42-2.7 5.39-5.27 5.68.42.36.79 1.06.79 2.15v3.19c0 .31.21.67.8.55A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}

function TwitterIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.9 2.02h3.68l-8.04 9.19L24 22.02h-7.41l-5.8-7.58-6.64 7.58H.47l8.6-9.83L0 2.02h7.59l5.24 6.93L18.9 2.02Zm-1.29 17.97h2.04L6.49 3.93H4.3l13.31 16.06Z" />
    </svg>
  );
}

export default function AuthorDashboardClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { searchQuery } = useAuthorStudioSearch();
  const bannerIdPrefix = useId().replace(/:/g, "");

  const statusParam = searchParams.get("status");
  const activeTab: "all" | "published" | "draft" | "scheduled" =
    statusParam === "published" ||
      statusParam === "draft" ||
      statusParam === "scheduled"
      ? statusParam
      : "all";
  const urlSearch = searchParams.get("search") ?? "";
  const effectiveSearch = searchQuery.trim() ? searchQuery : urlSearch;

  const [sort, setSort] = useState<AuthorSortOption>("newest");
  const [page, setPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);

  const { overview, isLoading, isFetching, error, updatePostStatus, deletePost } =
    useAuthorDashboard({
      page,
      perPage: 10,
      search: effectiveSearch,
      status: activeTab,
      sort,
    });

  const author = overview?.author;
  const stats = overview?.stats;
  const counts = overview?.counts;
  const posts = overview?.posts.data ?? [];
  const pagination = overview?.posts ?? {
    current_page: 1,
    last_page: 1,
    total: 0,
    from: null,
    to: null,
  };

  const avatarUrl = resolvePublicStorageUrl(author?.display_picture);
  const initials = (author?.display_name || author?.name || "A")
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const switchTab = (tab: "all" | "published" | "draft" | "scheduled") => {
    setPage(1);
    setOpenMenuId(null);
    router.push(tab === "all" ? "/author" : `/author?status=${tab}`);
  };

  const socialLinks = [
    { href: author?.linkedin_url, label: "LinkedIn", icon: LinkedInIcon },
    { href: author?.github_url, label: "GitHub", icon: GitHubIcon },
    { href: author?.website_url, label: "Website", icon: Globe },
    { href: author?.twitter_url, label: "Twitter / X", icon: TwitterIcon },
  ].filter((item) => item.href && isSafeUrl(item.href));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {error && (
        <DocsError
          error={error}
          fallback="Unable to load your author dashboard."
        />
      )}
      {updatePostStatus.error && (
        <DocsError
          error={updatePostStatus.error}
          fallback="Unable to update the post status."
        />
      )}
      {deletePost.error && (
        <DocsError
          error={deletePost.error}
          fallback="Unable to delete this post."
        />
      )}

      {/* Hero Profile Banner */}
      <section
        aria-label="Author profile overview"
        className="relative overflow-hidden rounded-2xl border border-border bg-[#090d16] px-6 py-6 text-white shadow-md sm:px-8 sm:py-7"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <svg
            className="h-full w-full"
            viewBox="0 0 1200 280"
            preserveAspectRatio="xMaxYMid slice"
            fill="none"
          >
            <defs>
              <linearGradient
                id={`${bannerIdPrefix}-base`}
                x1="0%"
                y1="65%"
                x2="100%"
                y2="10%"
              >
                <stop offset="0%" stopColor="#090d16" />
                <stop offset="38%" stopColor="#0d132c" />
                <stop offset="72%" stopColor="var(--primary)" stopOpacity="0.48" />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.9" />
              </linearGradient>

              <radialGradient
                id={`${bannerIdPrefix}-glow`}
                cx="82%"
                cy="12%"
                r="55%"
                fx="84%"
                fy="10%"
              >
                <stop offset="0%" stopColor="var(--secondary)" stopOpacity="0.58" />
                <stop offset="35%" stopColor="var(--primary)" stopOpacity="0.72" />
                <stop offset="72%" stopColor="#0d132c" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#090d16" stopOpacity="0" />
              </radialGradient>

              <linearGradient
                id={`${bannerIdPrefix}-wave1`}
                x1="15%"
                y1="95%"
                x2="95%"
                y2="10%"
              >
                <stop offset="0%" stopColor="#090d16" stopOpacity="0" />
                <stop offset="48%" stopColor="var(--primary)" stopOpacity="0.34" />
                <stop offset="84%" stopColor="var(--primary)" stopOpacity="0.78" />
                <stop offset="100%" stopColor="var(--secondary)" stopOpacity="0.45" />
              </linearGradient>

              <linearGradient
                id={`${bannerIdPrefix}-wave2`}
                x1="42%"
                y1="0%"
                x2="100%"
                y2="88%"
              >
                <stop offset="0%" stopColor="var(--secondary)" stopOpacity="0.55" />
                <stop offset="40%" stopColor="var(--primary)" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#090d16" stopOpacity="0.88" />
              </linearGradient>

              <linearGradient
                id={`${bannerIdPrefix}-wave3`}
                x1="55%"
                y1="100%"
                x2="96%"
                y2="15%"
              >
                <stop offset="0%" stopColor="#090d16" stopOpacity="0.92" />
                <stop offset="58%" stopColor="#0d132c" stopOpacity="0.75" />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.45" />
              </linearGradient>

              <linearGradient
                id={`${bannerIdPrefix}-rim`}
                x1="0%"
                y1="100%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="white" stopOpacity="0" />
                <stop offset="42%" stopColor="var(--secondary)" stopOpacity="0.42" />
                <stop offset="76%" stopColor="white" stopOpacity="0.35" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </linearGradient>

              <linearGradient
                id={`${bannerIdPrefix}-scrim`}
                x1="0%"
                y1="50%"
                x2="100%"
                y2="50%"
              >
                <stop offset="0%" stopColor="#090d16" stopOpacity="0.7" />
                <stop offset="65%" stopColor="#090d16" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#090d16" stopOpacity="0" />
              </linearGradient>

              <filter
                id={`${bannerIdPrefix}-blur`}
                x="-15%"
                y="-15%"
                width="130%"
                height="130%"
              >
                <feGaussianBlur stdDeviation="22" />
              </filter>
            </defs>

            <rect width="1200" height="280" fill="#090d16" />
            <rect width="1200" height="280" fill={`url(#${bannerIdPrefix}-base)`} />

            <ellipse
              cx="980"
              cy="32"
              rx="460"
              ry="200"
              fill={`url(#${bannerIdPrefix}-glow)`}
              filter={`url(#${bannerIdPrefix}-blur)`}
            />

            {/* Sweeping lower-left to top-right silk wave */}
            <path
              d="M 220 280 C 480 264, 675 152, 895 0 L 1200 0 L 1200 280 Z"
              fill={`url(#${bannerIdPrefix}-wave1)`}
            />

            {/* Overlapping diagonal cross-wave across upper-right */}
            <path
              d="M 505 0 C 660 116, 845 194, 1200 226 L 1200 0 Z"
              fill={`url(#${bannerIdPrefix}-wave2)`}
            />

            {/* Sculpted foreground wave along lower-right */}
            <path
              d="M 545 280 C 745 232, 925 138, 1200 108 L 1200 280 Z"
              fill={`url(#${bannerIdPrefix}-wave3)`}
            />

            {/* Luminous secondary crest rising toward upper-right corner */}
            <path
              d="M 695 280 C 820 192, 930 92, 1075 0 L 1200 0 L 1200 280 Z"
              fill={`url(#${bannerIdPrefix}-glow)`}
              fillOpacity="0.38"
            />

            {/* Soft silk fold rim highlights */}
            <path
              d="M 220 280 C 480 264, 675 152, 895 0"
              stroke={`url(#${bannerIdPrefix}-rim)`}
              strokeWidth="1.5"
            />
            <path
              d="M 505 0 C 660 116, 845 194, 1200 226"
              stroke={`url(#${bannerIdPrefix}-rim)`}
              strokeWidth="1.25"
            />
            <path
              d="M 695 280 C 820 192, 930 92, 1075 0"
              stroke={`url(#${bannerIdPrefix}-rim)`}
              strokeWidth="1.5"
            />

            {/* Subtle dark scrim under left identity copy for crisp contrast */}
            <rect
              width="560"
              height="280"
              fill={`url(#${bannerIdPrefix}-scrim)`}
            />
          </svg>
        </div>

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={author?.display_name ?? "Author avatar"}
                className="h-20 w-20 shrink-0 rounded-full border-2 border-white/80 object-cover shadow-md sm:h-24 sm:w-24"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 border-white/80 bg-white/10 text-2xl font-bold text-white shadow-md sm:h-24 sm:w-24">
                {initials}
              </div>
            )}

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-white sm:text-[26px]">
                  {author?.display_name || author?.name || "Loading..."}
                </h1>
                {author?.is_verified && (
                  <BadgeCheck
                    className="h-5 w-5 shrink-0 fill-primary text-white"
                    aria-label="Verified author"
                  />
                )}
              </div>

              {author?.specialty && (
                <p className="text-sm font-medium text-white/90">
                  {author.specialty}
                </p>
              )}

              {author?.bio && (
                <p className="line-clamp-2 max-w-2xl text-sm text-white/75">
                  {author.bio}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {socialLinks.map((social) => {
                  const Icon = social.icon;
                  return (
                    <a
                      key={social.label}
                      href={social.href ?? "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={social.label}
                      className="rounded-lg p-1.5 text-white/85 transition hover:bg-white/10 hover:text-white"
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </a>
                  );
                })}
                <Link
                  href="/blog"
                  aria-label="SwiftPY Blog Feed"
                  className="rounded-lg p-1.5 text-white/85 transition hover:bg-white/10 hover:text-white"
                >
                  <Rss className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>

          <div className="shrink-0">
            <Link
              href="/author/profile"
              className="inline-flex items-center gap-2 rounded-xl border border-white/70 bg-white/20 px-4 py-2 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Profile</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 6 KPI Metric Cards */}
      <section
        aria-label="Performance metrics"
        className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6"
      >
        <div className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3.5 shadow-xs">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <SquarePen className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xl font-bold tabular-nums text-foreground">
              {formatCompactCount(stats?.total_posts)}
            </p>
            <p className="truncate text-xs font-medium text-foreground-muted">
              Total Posts
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3.5 shadow-xs">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
            <Users className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xl font-bold tabular-nums text-foreground">
              {formatCompactCount(stats?.total_reads)}
            </p>
            <p className="truncate text-xs font-medium text-foreground-muted">
              Total Reads
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3.5 shadow-xs">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Heart className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xl font-bold tabular-nums text-foreground">
              {formatCompactCount(stats?.total_likes)}
            </p>
            <p className="truncate text-xs font-medium text-foreground-muted">
              Total Likes
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3.5 shadow-xs">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <Bookmark className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xl font-bold tabular-nums text-foreground">
              {formatCompactCount(stats?.total_bookmarks)}
            </p>
            <p className="truncate text-xs font-medium text-foreground-muted">
              Total Bookmarks
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3.5 shadow-xs">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xl font-bold tabular-nums text-foreground">
              {formatCompactCount(stats?.total_comments)}
            </p>
            <p className="truncate text-xs font-medium text-foreground-muted">
              Total Comments
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3.5 shadow-xs">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
            <Eye className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xl font-bold tabular-nums text-foreground">
              {formatCompactCount(stats?.post_views ?? stats?.total_reads)}
            </p>
            <p className="truncate text-xs font-medium text-foreground-muted">
              Post Views
            </p>
          </div>
        </div>
      </section>

      {/* Your Posts Table Card */}
      <section
        aria-labelledby="your-posts-heading"
        className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs"
      >
        <div className="flex flex-col gap-4 border-b border-border p-5 lg:flex-row lg:items-center lg:justify-between">
          <h2
            id="your-posts-heading"
            className="text-lg font-bold tracking-tight text-foreground"
          >
            Your Posts
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div role="tablist" aria-label="Filter posts by status" className="flex flex-wrap gap-1.5">
              {TABS.map((tab) => {
                const isActive = activeTab === tab.key;
                const countValue = counts?.[tab.key] ?? 0;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => switchTab(tab.key)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${isActive
                      ? "bg-secondary text-background"
                      : "border border-border bg-background-alt text-foreground-muted hover:text-foreground"
                      }`}
                  >
                    {tab.label} ({countValue})
                  </button>
                );
              })}
            </div>

            <label className="ml-auto sm:ml-2">
              <span className="sr-only">Sort posts</span>
              <select
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value as AuthorSortOption);
                  setPage(1);
                }}
                className={`${inputClassName} py-1.5 text-xs font-medium`}
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="popular">Most Viewed</option>
              </select>
            </label>
          </div>
        </div>

        <div className="divide-y divide-border">
          {isLoading ? (
            <div className="space-y-4 p-5">
              {[0, 1, 2].map((skeleton) => (
                <div
                  key={skeleton}
                  className="h-20 animate-pulse rounded-xl border border-border bg-background-alt"
                />
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <FileText
                className="mx-auto h-8 w-8 text-foreground-muted/60"
                aria-hidden="true"
              />
              <p className="mt-3 text-sm font-semibold text-foreground">
                {effectiveSearch
                  ? "No posts match your search."
                  : activeTab === "all"
                    ? "You haven't written any posts yet."
                    : `No ${activeTab} posts right now.`}
              </p>
              <p className="mt-1 text-xs text-foreground-muted">
                {effectiveSearch
                  ? "Try clearing your search or switching status filters."
                  : "Create your first story to share with the SwiftPY community."}
              </p>
              <div className="mt-4">
                <Link
                  href="/author/posts/create"
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-primary/90"
                >
                  <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Write New Post</span>
                </Link>
              </div>
            </div>
          ) : (
            posts.map((post) => {
              const thumbnailUrl = resolvePublicStorageUrl(post.thumbnail);
              const isPublished = post.status === "published";
              const displayDate = formatAuthorPostDate(
                post.published_at ?? post.scheduled_at ?? post.created_at,
              );
              const menuOpen = openMenuId === post.id;

              return (
                <div
                  key={post.id}
                  className="flex flex-col gap-4 p-5 transition hover:bg-background-alt/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-4">
                    <Link
                      href={`/author/posts/${post.id}/edit`}
                      className="h-16 w-28 shrink-0 overflow-hidden rounded-lg border border-border bg-background-alt"
                    >
                      {thumbnailUrl ? (
                        <img
                          src={thumbnailUrl}
                          alt={post.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-foreground-muted">
                          <FileText className="h-6 w-6" aria-hidden="true" />
                        </div>
                      )}
                    </Link>

                    <div className="min-w-0 flex-1 space-y-1">
                      <Link
                        href={`/author/posts/${post.id}/edit`}
                        className="block truncate text-base font-bold text-foreground transition hover:text-primary"
                      >
                        {post.title}
                      </Link>
                      <p className="line-clamp-1 text-sm text-foreground-muted">
                        {post.excerpt}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs text-foreground-muted">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                          {displayDate}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatCompactCount(post.views)} views
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Heart className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatCompactCount(post.likes_count)} likes
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatCompactCount(post.comments_count)} comments
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-end gap-3">
                    <AuthorStatusPill status={post.status} />

                    <div className="relative">
                      <button
                        type="button"
                        aria-label={`Actions for ${post.title}`}
                        onClick={() =>
                          setOpenMenuId(menuOpen ? null : post.id)
                        }
                        className="rounded-lg p-1.5 text-foreground-muted transition hover:bg-background-alt hover:text-foreground cursor-pointer"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>

                      {menuOpen && (
                        <div className="absolute right-0 z-20 mt-1.5 w-48 overflow-hidden rounded-xl border border-border bg-surface py-1 text-xs shadow-lg">
                          <Link
                            href={`/author/posts/${post.id}/edit`}
                            onClick={() => setOpenMenuId(null)}
                            className="flex items-center gap-2 px-3.5 py-2 font-medium text-foreground transition hover:bg-background-alt"
                          >
                            <Pencil className="h-3.5 w-3.5 text-foreground-muted" />
                            <span>Edit Post</span>
                          </Link>

                          {!isPublished ? (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                updatePostStatus.mutate({
                                  id: post.id,
                                  status: "published",
                                });
                              }}
                              className="flex w-full items-center gap-2 px-3.5 py-2 text-left font-medium text-accent transition hover:bg-background-alt cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Publish Now</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                updatePostStatus.mutate({
                                  id: post.id,
                                  status: "draft",
                                });
                              }}
                              className="flex w-full items-center gap-2 px-3.5 py-2 text-left font-medium text-foreground transition hover:bg-background-alt cursor-pointer"
                            >
                              <FileText className="h-3.5 w-3.5 text-foreground-muted" />
                              <span>Move to Draft</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              if (
                                window.confirm(
                                  `Delete "${post.title}"? This action cannot be undone.`,
                                )
                              ) {
                                deletePost.mutate(post.id);
                              }
                            }}
                            className="flex w-full items-center gap-2 px-3.5 py-2 text-left font-medium text-primary transition hover:bg-primary/10 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete Post</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <Link
                      href={
                        isPublished
                          ? `/blog/${encodeURIComponent(post.slug)}`
                          : `/author/posts/${post.id}/edit`
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-background-alt"
                    >
                      <span>{isPublished ? "View Post" : "Edit Post"}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <PaginationBar
          currentPage={pagination.current_page}
          lastPage={pagination.last_page}
          total={pagination.total}
          from={pagination.from}
          to={pagination.to}
          onPageChange={setPage}
          disabled={isFetching}
          itemLabel="posts"
        />
      </section>
    </div>
  );
}
