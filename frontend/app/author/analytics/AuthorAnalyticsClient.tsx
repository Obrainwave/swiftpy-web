"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Bookmark,
  Eye,
  Heart,
  MessageCircle,
  TrendingUp,
} from "lucide-react";
import {
  DocsError,
  DocsPanel,
  formatAuthorPostDate,
  formatCompactCount,
} from "../components/AuthorUi";
import { useAuthorAnalytics } from "../hooks/useAuthorDashboard";

const DAY_RANGES = [7, 30, 90] as const;

export default function AuthorAnalyticsClient() {
  const [days, setDays] = useState<(typeof DAY_RANGES)[number]>(30);
  const { data: analytics, isLoading, error } = useAuthorAnalytics(days);

  const dailyReads = analytics?.daily_reads ?? [];
  const maxDailyViews = Math.max(
    1,
    ...dailyReads.map((point) => Number(point.views || 0)),
  );
  const topPosts = analytics?.top_posts ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
            Audience Insights
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            Analytics
          </h1>
          <p className="mt-1 text-sm text-foreground-muted">
            Track readership trends, engagement, and top-performing articles.
          </p>
        </div>

        <div
          role="group"
          aria-label="Analytics time window"
          className="inline-flex rounded-xl border border-border bg-surface p-1"
        >
          {DAY_RANGES.map((range) => (
            <button
              key={range}
              type="button"
              onClick={() => setDays(range)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                days === range
                  ? "bg-primary text-white shadow-xs"
                  : "text-foreground-muted hover:text-foreground"
              }`}
            >
              Last {range} days
            </button>
          ))}
        </div>
      </div>

      {error && (
        <DocsError
          error={error}
          fallback="Unable to load author analytics."
        />
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-medium text-foreground-muted">
            Lifetime Reads
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
            {formatCompactCount(analytics?.stats.total_reads)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-medium text-foreground-muted">
            Total Likes
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
            {formatCompactCount(analytics?.stats.total_likes)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-medium text-foreground-muted">
            Total Bookmarks
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
            {formatCompactCount(analytics?.stats.total_bookmarks)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-medium text-foreground-muted">
            Followers
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
            {formatCompactCount(analytics?.stats.followers_count)}
          </p>
        </div>
      </div>

      <DocsPanel>
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="font-semibold text-foreground">
              Daily Reads ({days} days)
            </h2>
          </div>
          <span className="text-xs text-foreground-muted">
            Peak {formatCompactCount(maxDailyViews)} / day
          </span>
        </div>

        <div className="p-5">
          {isLoading ? (
            <div className="h-44 animate-pulse rounded-xl bg-background-alt" />
          ) : dailyReads.length === 0 ? (
            <p className="py-10 text-center text-sm text-foreground-muted">
              No read activity recorded in this window yet.
            </p>
          ) : (
            <div
              className="flex h-44 items-end gap-1.5"
              role="img"
              aria-label={`Daily read activity over the last ${days} days`}
            >
              {dailyReads.map((point) => {
                const ratio = point.views / maxDailyViews;
                const heightPct = point.views > 0 ? Math.max(8, ratio * 100) : 3;
                return (
                  <div
                    key={point.date}
                    title={`${point.date}: ${point.views} views`}
                    className="group flex h-full flex-1 flex-col items-center justify-end"
                  >
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-t-sm transition-all ${
                        point.views > 0
                          ? "bg-primary group-hover:bg-secondary"
                          : "bg-border"
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DocsPanel>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <DocsPanel>
            <div className="flex items-center gap-2 border-b border-border px-5 py-4">
              <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="font-semibold text-foreground">
                Top Performing Posts
              </h2>
            </div>

            {topPosts.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-foreground-muted">
                Publish a post to start measuring readership performance.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {topPosts.map((post) => (
                  <div
                    key={post.id}
                    className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/author/posts/${post.id}/edit`}
                        className="block truncate text-sm font-semibold text-foreground transition hover:text-primary"
                      >
                        {post.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-foreground-muted">
                        {formatAuthorPostDate(
                          post.published_at ?? post.created_at,
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-foreground-muted">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatCompactCount(post.views)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        {formatCompactCount(post.likes_count)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Bookmark className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                        {formatCompactCount(post.bookmarks_count)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatCompactCount(post.comments_count)}
                      </span>
                      {post.status === "published" && (
                        <Link
                          href={`/blog/${encodeURIComponent(post.slug)}`}
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          <span>View</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </DocsPanel>
        </div>

        <div className="space-y-4">
          {[
            { title: "Devices", items: analytics?.devices ?? [] },
            { title: "Browsers", items: analytics?.browsers ?? [] },
            { title: "Top Referrers", items: analytics?.referrers ?? [] },
          ].map((panel) => (
            <DocsPanel key={panel.title}>
              <div className="border-b border-border px-5 py-3.5">
                <h2 className="text-sm font-semibold text-foreground">
                  {panel.title}
                </h2>
              </div>
              <div className="p-4">
                {panel.items.length === 0 ? (
                  <p className="text-xs text-foreground-muted">
                    No data recorded yet.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {panel.items.map((item) => (
                      <li
                        key={item.label}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="truncate font-medium text-foreground">
                          {item.label}
                        </span>
                        <span className="rounded-md bg-background-alt px-2 py-0.5 font-mono text-foreground-muted">
                          {item.count}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </DocsPanel>
          ))}
        </div>
      </div>
    </div>
  );
}
