"use client";

import { useMemo, useState } from "react";
import { Eye, ImagePlus, Pencil, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { SearchableGroupedSelect } from "@/app/components/form/SearchableGroupedSelect";
import { PaginationBar } from "@/app/components/utils/PaginationBar";
import { buildBlogCategorySelectOptions } from "@/lib/blog/category-options";
import { resolvePublicStorageUrl } from "@/lib/docs/group-icons";
import {
  BlogPageHeader,
  BlogStatus,
  DocsError,
  DocsPanel,
  inputClassName,
} from "../components/BlogUi";
import {
  useBlogCategories,
  useBlogPosts,
  usePaginatedBlogPosts,
} from "../hooks/useBlog";
import type { BlogPostStatus } from "../types/blog.type";

const POST_STATUSES: BlogPostStatus[] = ["draft", "published", "archived"];

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}

export default function PostsClient() {
  const { deletePost } = useBlogPosts();
  const {
    categories,
    isLoading: categoriesLoading,
    error: categoriesError,
  } = useBlogCategories();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [page, setPage] = useState(1);
  const {
    posts: visiblePosts,
    pagination,
    isLoading,
    isFetching,
    error,
  } = usePaginatedBlogPosts({
    page,
    perPage: 20,
    search,
    status: statusFilter,
    categoryId: categoryFilter,
  });

  const groupedCategoryOptions = useMemo(
    () =>
      buildBlogCategorySelectOptions(categories, {
        valueBy: "id",
        maxLevels: 3,
      }),
    [categories],
  );

  const canCreate = categories.length > 0 && !categoriesLoading;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <BlogPageHeader
        title="Blog posts"
        description="Create, edit, and publish articles for your readers."
        action={
          canCreate ? (
            <Link
              href="/admin/blog/posts/create"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" />
              New post
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white opacity-50 shadow-sm"
            >
              <Plus className="h-4 w-4" />
              New post
            </button>
          )
        }
      />

      {categories.length === 0 &&
        !categoriesLoading &&
        !categoriesError &&
        !error && (
          <p className="rounded-xl border border-secondary/30 bg-secondary/5 px-4 py-3 text-sm text-foreground-muted">
            Add a blog category before creating a post.
          </p>
        )}
      {error && <DocsError error={error} fallback="Unable to load blog posts." />}
      {categoriesError && (
        <DocsError
          error={categoriesError}
          fallback="Unable to load blog categories."
        />
      )}
      {deletePost.error && (
        <DocsError error={deletePost.error} fallback="Unable to delete the post." />
      )}

      <DocsPanel>
        <div className="space-y-3 border-b border-border p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-foreground">All posts</h2>
              <p className="mt-0.5 text-xs text-foreground-muted">
                {visiblePosts.length} shown · {pagination.total} total
              </p>
            </div>
            <label className="relative block w-full sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search posts..."
                className={`${inputClassName} pl-9`}
                aria-label="Search blog posts"
              />
            </label>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label>
              <span className="sr-only">Filter by status</span>
              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
                className={inputClassName}
              >
                <option value="all">All statuses</option>
                {POST_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status.charAt(0).toUpperCase() + status.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <SearchableGroupedSelect
              id="posts-category-filter"
              ariaLabel="Filter by category"
              options={groupedCategoryOptions}
              emptyOption={{ value: "all", label: "All categories" }}
              value={categoryFilter}
              onChange={(nextValue) => {
                setCategoryFilter(nextValue);
                setPage(1);
              }}
              placeholder="All categories"
              searchPlaceholder="Search category..."
              emptyMessage="No matching categories."
              triggerClassName={inputClassName}
              className="min-w-44"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="bg-background-alt text-xs uppercase tracking-wide text-foreground-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Post</th>
                <th className="px-5 py-3 font-semibold">Category</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Views</th>
                <th className="px-5 py-3 font-semibold">Updated</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading || categoriesLoading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-foreground-muted">
                    Loading posts...
                  </td>
                </tr>
              ) : visiblePosts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-foreground-muted">
                    {search || statusFilter !== "all" || categoryFilter !== "all"
                      ? "No posts match these filters."
                      : "No posts yet."}
                  </td>
                </tr>
              ) : (
                visiblePosts.map((post) => {
                  const category = categories.find(
                    (item) => item.id === post.blog_category_id,
                  );
                  const thumbnail = resolvePublicStorageUrl(post.thumbnail);
                  const postTags = Array.isArray(post.tags) ? post.tags : [];
                  return (
                    <tr key={post.id} className="transition hover:bg-background-alt/60">
                      <td className="px-5 py-4">
                        <div className="flex items-start gap-3">
                          {thumbnail ? (
                            <img
                              src={thumbnail}
                              alt=""
                              className="h-12 w-16 shrink-0 rounded-lg border border-border object-cover"
                            />
                          ) : (
                            <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                              <ImagePlus className="h-4 w-4" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground">{post.title}</p>
                            <p className="mt-1 max-w-md truncate text-xs text-foreground-muted">
                              {post.excerpt}
                            </p>
                            {postTags.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {postTags.map((tag) => (
                                  <span
                                    key={tag.id}
                                    className="rounded-full bg-secondary/10 px-2 py-0.5 text-[11px] font-medium text-secondary"
                                  >
                                    {tag.name}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-foreground-muted">
                        {category?.name ?? post.category?.name ?? "—"}
                      </td>
                      <td className="px-5 py-4">
                        <BlogStatus status={post.status} />
                      </td>
                      <td className="px-5 py-4 text-right tabular-nums text-foreground-muted">
                        {(post.views ?? 0).toLocaleString()}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-foreground-muted">
                        {formatDate(post.updated_at)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          <Link
                            href={`/admin/blog/posts/${post.id}`}
                            aria-label={`View ${post.title}`}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <Link
                            href={`/admin/blog/posts/${post.id}/edit`}
                            aria-label={`Edit ${post.title}`}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Delete "${post.title}"? Its comments will also be deleted.`,
                                )
                              ) {
                                deletePost.mutate(post.id);
                              }
                            }}
                            aria-label={`Delete ${post.title}`}
                            disabled={deletePost.isPending}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-primary/10 hover:text-primary disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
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
      </DocsPanel>
    </div>
  );
}
