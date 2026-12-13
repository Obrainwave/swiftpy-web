"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Eye,
  MessageSquare,
  Monitor,
  Pencil,
  Smartphone,
  Tablet,
  User,
} from "lucide-react";
import { PublishedRichContent } from "@/app/components/editor/PublishedRichContent";
import { resolvePublicStorageUrl } from "@/lib/docs/group-icons";
import {
  BlogCommentStatus,
  BlogDrawer,
  BlogStatus,
  DocsError,
  DocsPanel,
} from "../../components/BlogUi";
import { useBlogPost, useBlogPostViews } from "../../hooks/useBlog";
import type { BlogComment, BlogPostView } from "../../types/blog.type";

type DrawerTab = "comments" | "views";

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

function commentAuthor(comment: BlogComment): string {
  const user = comment.user;
  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(" ");
  return user?.name || fullName || user?.email || `User #${comment.user_id}`;
}

function DeviceIcon({ device }: { device: string | null }) {
  const Icon = device === "mobile" ? Smartphone : device === "tablet" ? Tablet : Monitor;
  return <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />;
}

function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-background px-4 py-3">
      <span className="text-primary">{icon}</span>
      <div>
        <p className="text-xs text-foreground-muted">{label}</p>
        <p className="text-sm font-semibold text-foreground">{value}</p>
      </div>
    </div>
  );
}

function CommentsList({ comments }: { comments: BlogComment[] }) {
  if (comments.length === 0) {
    return <p className="px-6 py-12 text-center text-sm text-foreground-muted">No comments yet.</p>;
  }
  return (
    <ul className="divide-y divide-border">
      {comments.map((comment) => {
        const name = commentAuthor(comment);
        return (
          <li key={comment.id} className="flex gap-3 px-6 py-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold uppercase text-primary">
              {name.charAt(0)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{name}</p>
                  {comment.user?.email && (
                    <p className="truncate text-xs text-foreground-muted">{comment.user.email}</p>
                  )}
                </div>
                <BlogCommentStatus approved={comment.status} />
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-foreground">
                {comment.comment}
              </p>
              <p className="mt-2 text-xs text-foreground-muted">
                {formatDateTime(comment.created_at)}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function ViewsTable({ views }: { views: BlogPostView[] }) {
  if (views.length === 0) {
    return <p className="px-6 py-12 text-center text-sm text-foreground-muted">No views recorded yet.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1100px] text-left text-sm">
        <thead className="sticky top-0 bg-background-alt text-xs uppercase tracking-wide text-foreground-muted">
          <tr>
            <th className="px-4 py-3 font-semibold">Viewed at</th>
            <th className="px-4 py-3 font-semibold">Viewer</th>
            <th className="px-4 py-3 font-semibold">IP address</th>
            <th className="px-4 py-3 font-semibold">Location</th>
            <th className="px-4 py-3 font-semibold">Device</th>
            <th className="px-4 py-3 font-semibold">Browser</th>
            <th className="px-4 py-3 font-semibold">OS</th>
            <th className="px-4 py-3 font-semibold">Referrer</th>
            <th className="px-4 py-3 font-semibold">Session</th>
            <th className="px-4 py-3 font-semibold">User agent</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {views.map((view) => (
            <tr key={view.id} className="align-top hover:bg-background-alt/60">
              <td className="whitespace-nowrap px-4 py-3 text-foreground">
                {formatDateTime(view.created_at)}
              </td>
              <td className="px-4 py-3">
                {view.user_id ? (
                  <span className="font-medium text-foreground">
                    {view.user?.name || view.user?.email || `User #${view.user_id}`}
                  </span>
                ) : (
                  <span className="text-foreground-muted">Guest</span>
                )}
              </td>
              <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-foreground-muted">
                {view.ip_address ?? "—"}
              </td>
              <td className="px-4 py-3 text-foreground-muted">{view.location ?? "—"}</td>
              <td className="px-4 py-3 capitalize text-foreground-muted">
                <span className="inline-flex items-center gap-1.5">
                  <DeviceIcon device={view.device} />
                  {view.device ?? "—"}
                </span>
              </td>
              <td className="px-4 py-3 text-foreground-muted">{view.browser ?? "—"}</td>
              <td className="px-4 py-3 text-foreground-muted">{view.os ?? "—"}</td>
              <td className="max-w-[180px] truncate px-4 py-3 text-foreground-muted" title={view.referrer ?? undefined}>
                {view.referrer ?? "Direct"}
              </td>
              <td className="max-w-[120px] truncate px-4 py-3 font-mono text-xs text-foreground-muted" title={view.session_id ?? undefined}>
                {view.session_id ?? "—"}
              </td>
              <td className="max-w-[220px] truncate px-4 py-3 text-xs text-foreground-muted" title={view.user_agent ?? undefined}>
                {view.user_agent ?? "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function PostDetailClient({ id }: { id: number }) {
  const [tab, setTab] = useState<DrawerTab | null>(null);
  const { data: post, isLoading, error } = useBlogPost(id);
  const viewsQuery = useBlogPostViews(id, tab === "views");

  if (isLoading) {
    return <p role="status" className="py-12 text-center text-sm text-foreground-muted">Loading post...</p>;
  }
  if (error || !post) {
    return <DocsError error={error} message="Could not load this post." />;
  }

  const comments = post.comments ?? [];
  const image = resolvePublicStorageUrl(post.image || post.thumbnail);
  const tabs: { key: DrawerTab; label: string; count: number }[] = [
    { key: "comments", label: "Comments", count: comments.length },
    { key: "views", label: "Views", count: viewsQuery.data?.length ?? post.views ?? 0 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Link
            href="/admin/blog/posts"
            className="inline-flex items-center gap-2 text-sm font-semibold text-foreground-muted transition hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            All posts
          </Link>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">{post.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-foreground-muted">
            <BlogStatus status={post.status} />
            <span>{post.category?.name ?? "Uncategorized"}</span>
            <span>/{post.slug}</span>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link
            href={`/admin/blog/posts/${post.id}/edit`}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-foreground transition hover:bg-background-alt"
          >
            <Pencil className="h-4 w-4" />
            Edit post
          </Link>
          <button
            type="button"
            onClick={() => setTab("comments")}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-foreground transition hover:bg-background-alt"
          >
            <MessageSquare className="h-4 w-4" />
            Comments
            <span className="rounded-full bg-primary/10 px-2 text-xs text-primary">{comments.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("views")}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-foreground transition hover:bg-background-alt"
          >
            <Eye className="h-4 w-4" />
            Views
            <span className="rounded-full bg-primary/10 px-2 text-xs text-primary">
              {(post.views ?? 0).toLocaleString()}
            </span>
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={<Eye className="h-4 w-4" />} label="Total views" value={(post.views ?? 0).toLocaleString()} />
        <Stat icon={<MessageSquare className="h-4 w-4" />} label="Comments" value={String(comments.length)} />
        <Stat icon={<User className="h-4 w-4" />} label="Author" value={post.author?.name ?? "—"} />
        <Stat icon={<Calendar className="h-4 w-4" />} label="Published" value={formatDateTime(post.created_at)} />
      </div>

      <DocsPanel>
        {image && (
          <img src={image} alt="" className="max-h-80 w-full border-b border-border object-cover" />
        )}
        <div className="space-y-5 p-6">
          <p className="text-base text-foreground-muted">{post.excerpt}</p>
          {(Array.isArray(post.tags) ? post.tags : []).length > 0 && (
            <div className="flex flex-wrap gap-2">
              {(Array.isArray(post.tags) ? post.tags : []).map((tag) => (
                <span
                  key={tag.id}
                  className="rounded-full border border-secondary/20 bg-secondary/10 px-2.5 py-1 text-xs font-medium text-secondary"
                >
                  {tag.name}
                </span>
              ))}
            </div>
          )}
          <PublishedRichContent markdown={post.content} keyPrefix="admin-blog-post" />
        </div>
      </DocsPanel>

      {tab && (
        <BlogDrawer
          title={tab === "comments" ? "Comments" : "Views"}
          subtitle={post.title}
          onClose={() => setTab(null)}
        >
          <div role="tablist" className="sticky top-0 z-10 flex gap-1 border-b border-border bg-surface px-4 pt-2">
            {tabs.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={tab === item.key}
                onClick={() => setTab(item.key)}
                className={`-mb-px border-b-2 px-3 py-2.5 text-sm font-semibold transition ${
                  tab === item.key
                    ? "border-primary text-primary"
                    : "border-transparent text-foreground-muted hover:text-foreground"
                }`}
              >
                {item.label} <span className="text-xs opacity-70">({item.count})</span>
              </button>
            ))}
          </div>
          {tab === "comments" ? (
            <CommentsList comments={comments} />
          ) : viewsQuery.isLoading ? (
            <p role="status" className="px-6 py-12 text-center text-sm text-foreground-muted">Loading views...</p>
          ) : viewsQuery.error ? (
            <div className="p-6">
              <DocsError error={viewsQuery.error} message="Could not load views." />
            </div>
          ) : (
            <ViewsTable views={viewsQuery.data ?? []} />
          )}
        </BlogDrawer>
      )}
    </div>
  );
}
