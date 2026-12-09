"use client";

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { Eye, ImagePlus, Pencil, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import RichTextEditor from "@/app/components/editor/RichTextEditor";
import { useAutoSlug } from "@/app/admin/docs/hooks/useAutoSlug";
import { parseApiError } from "@/app/api/error";
import { ImageDimensionsFields } from "@/app/components/form/ImageDimensionsFields";
import { SearchableGroupedSelect } from "@/app/components/form/SearchableGroupedSelect";
import { PaginationBar } from "@/app/components/utils/PaginationBar";
import { buildBlogCategorySelectOptions } from "@/lib/blog/category-options";
import { validateImageDimensions } from "@/lib/form/image-dimensions";
import { resolvePublicStorageUrl } from "@/lib/docs/group-icons";
import {
  BlogPageHeader,
  BlogStatus,
  DocsError,
  DocsFieldError,
  DocsModal,
  DocsPanel,
  FormActions,
  inputClassName,
} from "../components/BlogUi";
import {
  useBlogAuthors,
  useBlogCategories,
  useBlogPosts,
  usePaginatedBlogPosts,
} from "../hooks/useBlog";
import type {
  BlogPost,
  BlogPostPayload,
  BlogPostStatus,
} from "../types/blog.type";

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
  const {
    createPost,
    updatePost,
    deletePost,
  } = useBlogPosts();
  const {
    categories,
    isLoading: categoriesLoading,
    error: categoriesError,
  } = useBlogCategories();
  const { authors } = useBlogAuthors();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [page, setPage] = useState(1);
  const {
    posts: pagedPosts,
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
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BlogPost | null>(null);
  const [categoryId, setCategoryId] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [content, setContent] = useState("");
  const [contentError, setContentError] = useState("");
  const [thumbnailError, setThumbnailError] = useState("");
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [thumbnailWidth, setThumbnailWidth] = useState("");
  const [thumbnailHeight, setThumbnailHeight] = useState("");
  const [thumbnailWidthError, setThumbnailWidthError] = useState("");
  const [thumbnailHeightError, setThumbnailHeightError] = useState("");
  const [imageWidth, setImageWidth] = useState("");
  const [imageHeight, setImageHeight] = useState("");
  const [imageWidthError, setImageWidthError] = useState("");
  const [imageHeightError, setImageHeightError] = useState("");
  const titleSlug = useAutoSlug();

  useEffect(() => {
    return () => {
      if (thumbnailPreview) URL.revokeObjectURL(thumbnailPreview);
    };
  }, [thumbnailPreview]);

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  const visiblePosts = pagedPosts;

  const groupedCategoryOptions = useMemo(
    () =>
      buildBlogCategorySelectOptions(categories, {
        valueBy: "id",
        maxLevels: 3,
      }),
    [categories]
  );

  const effectiveCategoryId =
    categoryId || (!editing && categories[0] ? String(categories[0].id) : "");

  const openForm = (post?: BlogPost) => {
    setEditing(post ?? null);
    setCategoryId(
      post?.blog_category_id
        ? String(post.blog_category_id)
        : categories[0]
          ? String(categories[0].id)
          : ""
    );
    setCategoryError("");
    setContent(post?.content ?? "");
    setContentError("");
    setThumbnailError("");
    setThumbnailFile(null);
    setImageFile(null);
    setThumbnailPreview(null);
    setImagePreview(null);
    setThumbnailWidth("");
    setThumbnailHeight("");
    setThumbnailWidthError("");
    setThumbnailHeightError("");
    setImageWidth("");
    setImageHeight("");
    setImageWidthError("");
    setImageHeightError("");
    titleSlug.reset(post?.title ?? "", post?.slug ?? "");
    createPost.reset();
    updatePost.reset();
    setModalOpen(true);
  };

  const handleThumbnailChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setThumbnailFile(file);
    setThumbnailPreview(file ? URL.createObjectURL(file) : null);
  };

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setImageFile(file);
    setImagePreview(file ? URL.createObjectURL(file) : null);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const selectedCategoryId = Number(values.get("blog_category_id"));
    if (!selectedCategoryId) {
      setCategoryError("Select a category.");
      return;
    }
    if (!content.trim()) {
      setContentError("Post content is required.");
      return;
    }
    if (!editing && !thumbnailFile) {
      setThumbnailError("Choose a thumbnail image for the new post.");
      return;
    }
    const thumbnailDimensions = validateImageDimensions(
      thumbnailWidth,
      thumbnailHeight,
      { width: "Thumbnail width", height: "Thumbnail height" }
    );
    const featureDimensions = validateImageDimensions(imageWidth, imageHeight, {
      width: "Feature image width",
      height: "Feature image height",
    });
    if (thumbnailDimensions.hasError || featureDimensions.hasError) {
      setThumbnailWidthError(thumbnailDimensions.widthError ?? "");
      setThumbnailHeightError(thumbnailDimensions.heightError ?? "");
      setImageWidthError(featureDimensions.widthError ?? "");
      setImageHeightError(featureDimensions.heightError ?? "");
      return;
    }

    setCategoryError("");
    setContentError("");
    setThumbnailError("");
    setThumbnailWidthError("");
    setThumbnailHeightError("");
    setImageWidthError("");
    setImageHeightError("");

    const payload: BlogPostPayload = {
      title: titleSlug.source.trim(),
      slug: titleSlug.slug.trim(),
      blog_category_id: selectedCategoryId,
      author_id: Number(values.get("author_id")) || null,
      excerpt: String(values.get("excerpt") ?? "").trim(),
      content,
      sort_order: Number(values.get("sort_order") ?? 0),
      tags: String(values.get("tags") ?? "").trim() || null,
      canonical_url: String(values.get("canonical_url") ?? "").trim() || null,
      meta_title: String(values.get("meta_title") ?? "").trim() || null,
      meta_description:
        String(values.get("meta_description") ?? "").trim() || null,
      thumbnail: editing?.thumbnail ?? null,
      image: editing?.image ?? null,
      thumbnailFile,
      imageFile,
      thumbnailWidth: thumbnailDimensions.width,
      thumbnailHeight: thumbnailDimensions.height,
      imageWidth: featureDimensions.width,
      imageHeight: featureDimensions.height,
      status: String(values.get("status") ?? "draft") as BlogPostStatus,
    };

    if (editing) {
      updatePost.mutate(
        { id: editing.id, ...payload },
        { onSuccess: () => setModalOpen(false) }
      );
    } else {
      createPost.mutate(payload, { onSuccess: () => setModalOpen(false) });
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    createPost.reset();
    updatePost.reset();
  };

  const mutationError = createPost.error ?? updatePost.error;
  const fieldErrors = mutationError
    ? parseApiError(mutationError, "Unable to save the post.").fieldErrors
    : {};

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <BlogPageHeader
        title="Blog posts"
        description="Create, edit, and publish articles for your readers."
        action={
          <button
            type="button"
            onClick={() => openForm()}
            disabled={categories.length === 0 || categoriesLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            New post
          </button>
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
                    (item) => item.id === post.blog_category_id
                  );
                  const thumbnail = resolvePublicStorageUrl(post.thumbnail);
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
                          <button
                            type="button"
                            onClick={() => openForm(post)}
                            aria-label={`Edit ${post.title}`}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Delete "${post.title}"? Its comments will also be deleted.`
                                )
                              ) {
                                deletePost.mutate(post.id);
                              }
                            }}
                            aria-label={`Delete ${post.title}`}
                            disabled={deletePost.isPending}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-red-500/10 hover:text-red-500 disabled:opacity-50"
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

      {modalOpen && (
        <DocsModal
          title={editing ? "Edit post" : "Create post"}
          onClose={closeModal}
          wide
        >
          {mutationError && (
            <div className="px-5 pt-4">
              <DocsError
                error={mutationError}
                fallback="Unable to save the post."
                scrollIntoViewOnChange
              />
            </div>
          )}
          <form onSubmit={submit} className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Title</span>
                <input
                  required
                  maxLength={255}
                  value={titleSlug.source}
                  onChange={(event) => titleSlug.handleSourceChange(event.target.value)}
                  className={inputClassName}
                />
                <DocsFieldError message={fieldErrors.title} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Slug</span>
                <input
                  required
                  maxLength={255}
                  value={titleSlug.slug}
                  onChange={(event) => titleSlug.handleSlugChange(event.target.value)}
                  className={inputClassName}
                  placeholder="building-with-swiftpy"
                />
                <DocsFieldError message={fieldErrors.slug} />
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block space-y-1.5 sm:col-span-3">
                <span className="text-sm font-medium">Author</span>
                <select
                  key={`${editing?.id ?? "new"}-${authors.length}`}
                  name="author_id"
                  defaultValue={editing?.author_id ?? ""}
                  className={inputClassName}
                >
                  <option value="">Me (current user)</option>
                  {authors.map((author) => (
                    <option key={author.id} value={author.user_id}>
                      {author.display_name || author.name}
                    </option>
                  ))}
                </select>
                <DocsFieldError message={fieldErrors.author_id} />
              </label>
              <SearchableGroupedSelect
                id="post-category-select"
                name="blog_category_id"
                label="Category"
                required
                options={groupedCategoryOptions}
                value={effectiveCategoryId}
                onChange={(nextValue) => {
                  setCategoryId(nextValue);
                  if (nextValue) setCategoryError("");
                }}
                placeholder={
                  categories.length > 0
                    ? "Select category..."
                    : "No categories available"
                }
                searchPlaceholder="Search category..."
                emptyMessage="No matching categories."
                triggerClassName={inputClassName}
                error={categoryError || fieldErrors.blog_category_id}
                disabled={categoriesLoading || categories.length === 0}
                className="sm:col-span-2"
              />
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Status</span>
                <select
                  name="status"
                  defaultValue={editing?.status ?? "draft"}
                  className={inputClassName}
                >
                  {POST_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status.charAt(0).toUpperCase() + status.slice(1)}
                    </option>
                  ))}
                </select>
                <DocsFieldError message={fieldErrors.status} />
              </label>
            </div>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Excerpt</span>
              <textarea
                name="excerpt"
                required
                maxLength={255}
                rows={2}
                defaultValue={editing?.excerpt ?? ""}
                className={inputClassName}
                placeholder="A short summary for the post listing"
              />
              <DocsFieldError message={fieldErrors.excerpt} />
            </label>
            <div className="space-y-1.5">
              <span className="block text-sm font-medium">Content</span>
              <RichTextEditor
                key={`blog-post-content-${editing?.id ?? "new"}`}
                value={content}
                onChange={setContent}
                placeholder="Write the blog post..."
              />
              <DocsFieldError
                message={(fieldErrors.content ?? contentError) || undefined}
              />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium">Thumbnail</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleThumbnailChange}
                    required={!editing}
                    className="block w-full text-sm text-foreground-muted file:mr-3 file:rounded-lg file:border-0 file:bg-background-alt file:px-3 file:py-2 file:text-xs file:font-semibold file:text-foreground"
                  />
                </label>
                {(thumbnailPreview || resolvePublicStorageUrl(editing?.thumbnail)) && (
                  <img
                    src={thumbnailPreview ?? resolvePublicStorageUrl(editing?.thumbnail) ?? ""}
                    alt="Thumbnail preview"
                    className="h-24 w-40 rounded-lg border border-border object-cover"
                  />
                )}
                <p className="text-xs text-foreground-muted">
                  JPG, PNG, WebP, or GIF up to 2 MB · Converted to WebP. Required for new posts.
                </p>
                <DocsFieldError
                  message={fieldErrors.thumbnail ?? thumbnailError}
                />
                <ImageDimensionsFields
                  title="Thumbnail dimensions (optional)"
                  width={thumbnailWidth}
                  height={thumbnailHeight}
                  onWidthChange={(val) => {
                    setThumbnailWidth(val);
                    if (thumbnailWidthError) setThumbnailWidthError("");
                  }}
                  onHeightChange={(val) => {
                    setThumbnailHeight(val);
                    if (thumbnailHeightError) setThumbnailHeightError("");
                  }}
                  widthError={thumbnailWidthError || fieldErrors.thumbnail_width}
                  heightError={thumbnailHeightError || fieldErrors.thumbnail_height}
                />
              </div>
              <div className="space-y-2">
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium">Feature image (optional)</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleImageChange}
                    className="block w-full text-sm text-foreground-muted file:mr-3 file:rounded-lg file:border-0 file:bg-background-alt file:px-3 file:py-2 file:text-xs file:font-semibold file:text-foreground"
                  />
                </label>
                {(imagePreview || resolvePublicStorageUrl(editing?.image)) && (
                  <img
                    src={imagePreview ?? resolvePublicStorageUrl(editing?.image) ?? ""}
                    alt="Feature image preview"
                    className="h-24 w-40 rounded-lg border border-border object-cover"
                  />
                )}
                <p className="text-xs text-foreground-muted">
                  JPG, PNG, WebP, or GIF up to 2 MB · Converted to WebP.
                </p>
                <DocsFieldError message={fieldErrors.image} />
                <ImageDimensionsFields
                  title="Feature image dimensions (optional)"
                  width={imageWidth}
                  height={imageHeight}
                  onWidthChange={(val) => {
                    setImageWidth(val);
                    if (imageWidthError) setImageWidthError("");
                  }}
                  onHeightChange={(val) => {
                    setImageHeight(val);
                    if (imageHeightError) setImageHeightError("");
                  }}
                  widthError={imageWidthError || fieldErrors.image_width}
                  heightError={imageHeightError || fieldErrors.image_height}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Tags</span>
                <input
                  name="tags"
                  maxLength={255}
                  defaultValue={editing?.tags ?? ""}
                  className={inputClassName}
                  placeholder="python, releases, guide"
                />
                <DocsFieldError message={fieldErrors.tags} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Sort order</span>
                <input
                  name="sort_order"
                  type="number"
                  min={0}
                  defaultValue={editing?.sort_order ?? 0}
                  className={inputClassName}
                />
                <DocsFieldError message={fieldErrors.sort_order} />
              </label>
            </div>
            <details className="rounded-xl border border-border bg-background-alt/40 p-4">
              <summary className="cursor-pointer text-sm font-semibold text-foreground">
                Search engine settings
              </summary>
              <div className="mt-4 space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium">Canonical URL</span>
                  <input
                    name="canonical_url"
                    type="url"
                    maxLength={255}
                    defaultValue={editing?.canonical_url ?? ""}
                    className={inputClassName}
                    placeholder="https://example.com/blog/post"
                  />
                  <DocsFieldError message={fieldErrors.canonical_url} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium">Meta title</span>
                  <input
                    name="meta_title"
                    maxLength={255}
                    defaultValue={editing?.meta_title ?? ""}
                    className={inputClassName}
                  />
                  <DocsFieldError message={fieldErrors.meta_title} />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium">Meta description</span>
                  <textarea
                    name="meta_description"
                    rows={3}
                    defaultValue={editing?.meta_description ?? ""}
                    className={inputClassName}
                  />
                  <DocsFieldError message={fieldErrors.meta_description} />
                </label>
              </div>
            </details>
            <FormActions
              onCancel={closeModal}
              pending={createPost.isPending || updatePost.isPending}
            />
          </form>
        </DocsModal>
      )}
    </div>
  );
}
