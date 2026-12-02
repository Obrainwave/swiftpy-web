"use client";

import { useMemo, useState } from "react";
import { Check, Search, Trash2, X } from "lucide-react";
import {
  BlogPageHeader,
  BlogCommentStatus,
  DocsError,
  DocsPanel,
  inputClassName,
} from "../components/BlogUi";
import { useBlogComments } from "../hooks/useBlog";
import type { BlogComment } from "../types/blog.type";

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
}

function getCommentAuthor(comment: BlogComment): string {
  const user = comment.user;
  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(" ");
  return user?.name || fullName || user?.email || `User #${comment.user_id}`;
}

export default function CommentsClient() {
  const {
    comments,
    isLoading,
    error,
    updateComment,
    deleteComment,
  } = useBlogComments();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const filteredComments = useMemo(() => {
    const term = search.trim().toLowerCase();
    return comments.filter((comment) => {
      const matchesTerm = `${comment.comment} ${getCommentAuthor(comment)} ${
        comment.blog_post?.title ?? ""
      }`
        .toLowerCase()
        .includes(term);
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "approved" ? comment.status : !comment.status);
      return matchesTerm && matchesStatus;
    });
  }, [comments, search, statusFilter]);

  const toggleStatus = (comment: BlogComment) => {
    updateComment.mutate({
      id: comment.id,
      blog_post_id: comment.blog_post_id,
      user_id: comment.user_id,
      comment: comment.comment,
      status: !comment.status,
    });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <BlogPageHeader
        title="Blog comments"
        description="Review community feedback and manage comment visibility."
        action={
          <div className="rounded-xl border border-border bg-surface px-4 py-2 text-sm text-foreground-muted">
            <span className="font-semibold text-foreground">
              {comments.filter((comment) => !comment.status).length}
            </span>{" "}
            awaiting approval
          </div>
        }
      />

      {error && <DocsError error={error} fallback="Unable to load blog comments." />}
      {updateComment.error && (
        <DocsError
          error={updateComment.error}
          fallback="Unable to update the comment."
        />
      )}
      {deleteComment.error && (
        <DocsError
          error={deleteComment.error}
          fallback="Unable to delete the comment."
        />
      )}

      <DocsPanel>
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-foreground">All comments</h2>
            <p className="mt-0.5 text-xs text-foreground-muted">
              {filteredComments.length} shown · {comments.length} total
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:max-w-xl sm:flex-row">
            <label className="relative block min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search comments..."
                className={`${inputClassName} pl-9`}
                aria-label="Search blog comments"
              />
            </label>
            <label>
              <span className="sr-only">Filter by approval status</span>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className={inputClassName}
              >
                <option value="all">All statuses</option>
                <option value="pending">Awaiting approval</option>
                <option value="approved">Approved</option>
              </select>
            </label>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-background-alt text-xs uppercase tracking-wide text-foreground-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Comment</th>
                <th className="px-5 py-3 font-semibold">Post</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Submitted</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-foreground-muted">
                    Loading comments...
                  </td>
                </tr>
              ) : filteredComments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-foreground-muted">
                    {search || statusFilter !== "all"
                      ? "No comments match these filters."
                      : "No comments yet."}
                  </td>
                </tr>
              ) : (
                filteredComments.map((comment) => (
                  <tr key={comment.id} className="transition hover:bg-background-alt/60">
                    <td className="max-w-[32rem] px-5 py-4">
                      <p className="line-clamp-3 whitespace-pre-wrap text-foreground">
                        {comment.comment}
                      </p>
                      <p className="mt-2 text-xs text-foreground-muted">
                        By {getCommentAuthor(comment)}
                      </p>
                    </td>
                    <td className="max-w-[14rem] px-5 py-4">
                      <p className="truncate font-medium text-foreground">
                        {comment.blog_post?.title ?? `Post #${comment.blog_post_id}`}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <BlogCommentStatus approved={comment.status} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-foreground-muted">
                      {formatDate(comment.created_at)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => toggleStatus(comment)}
                          disabled={updateComment.isPending}
                          aria-label={
                            comment.status
                              ? `Mark comment ${comment.id} as pending`
                              : `Approve comment ${comment.id}`
                          }
                          className={`rounded-lg p-2 transition disabled:opacity-50 ${
                            comment.status
                              ? "text-foreground-muted hover:bg-secondary/10 hover:text-secondary"
                              : "text-accent hover:bg-accent/10"
                          }`}
                        >
                          {comment.status ? (
                            <X className="h-4 w-4" />
                          ) : (
                            <Check className="h-4 w-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm("Delete this comment?")) {
                              deleteComment.mutate(comment.id);
                            }
                          }}
                          disabled={deleteComment.isPending}
                          aria-label={`Delete comment ${comment.id}`}
                          className="rounded-lg p-2 text-foreground-muted transition hover:bg-red-500/10 hover:text-red-500 disabled:opacity-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </DocsPanel>
    </div>
  );
}
