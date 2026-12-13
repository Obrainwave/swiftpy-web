"use client";

import {
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarClock, Eye } from "lucide-react";
import RichTextEditor, {
  type EditorImageUploader,
} from "@/app/components/editor/RichTextEditor";
import { useAutoSlug } from "@/app/admin/docs/hooks/useAutoSlug";
import { parseApiError } from "@/app/api/error";
import { ImageDimensionsFields } from "@/app/components/form/ImageDimensionsFields";
import { SearchableGroupedSelect } from "@/app/components/form/SearchableGroupedSelect";
import { TagInput, type TagOption } from "@/app/components/form/TagInput";
import { buildBlogCategorySelectOptions } from "@/lib/blog/category-options";
import { validateImageDimensions } from "@/lib/form/image-dimensions";
import { resolvePublicStorageUrl } from "@/lib/docs/group-icons";
import {
  BlogPageHeader,
  DocsError,
  DocsFieldError,
  DocsPanel,
  FormActions,
  inputClassName,
} from "../../components/BlogUi";
import {
  useBlogAuthors,
  useBlogCategories,
  useBlogPosts,
  useBlogTagInput,
} from "../../hooks/useBlog";
import type {
  BlogAuthorOption,
  BlogCategory,
  BlogPost,
  BlogPostPayload,
  BlogPostStatus,
} from "../../types/blog.type";

const POST_STATUSES: BlogPostStatus[] = [
  "draft",
  "scheduled",
  "published",
  "archived",
];
const MAX_POST_TAGS = 5;

function toTagOptions(post?: BlogPost | null): TagOption[] {
  return (post?.tags ?? []).slice(0, MAX_POST_TAGS).map((tag) => ({
    id: tag.id,
    name: tag.name,
    slug: tag.slug,
  }));
}

function toDateTimeLocalValue(iso?: string | null): string {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(
    parsed.getDate(),
  )}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}

export interface BlogPostFormTagPicker {
  query: string;
  setQuery: (next: string) => void;
  suggestions: TagOption[];
  isLoading: boolean;
  isCreating: boolean;
  searchError: string | null;
  createTagOption: (name: string) => Promise<TagOption | null>;
}

export interface BlogPostFormViewProps {
  mode: "create" | "edit";
  initialPost?: BlogPost | null;
  backHref: string;
  backLabel?: string;
  viewPostHref?: string;
  showAuthorSelect?: boolean;
  authors?: BlogAuthorOption[];
  categories: BlogCategory[];
  categoriesLoading: boolean;
  categoriesError: unknown;
  tagPicker: BlogPostFormTagPicker;
  onUploadEditorImage?: EditorImageUploader;
  onCreatePost: (
    payload: BlogPostPayload,
    callbacks: { onSuccess: () => void },
  ) => void;
  onUpdatePost: (
    payload: BlogPostPayload & { id: number },
    callbacks: { onSuccess: () => void },
  ) => void;
  createPending: boolean;
  updatePending: boolean;
  createError: unknown;
  updateError: unknown;
}

export function BlogPostFormView({
  mode,
  initialPost = null,
  backHref,
  backLabel = "All posts",
  viewPostHref,
  showAuthorSelect = true,
  authors = [],
  categories,
  categoriesLoading,
  categoriesError,
  tagPicker,
  onUploadEditorImage,
  onCreatePost,
  onUpdatePost,
  createPending,
  updatePending,
  createError,
  updateError,
}: BlogPostFormViewProps) {
  const router = useRouter();
  const isEdit = mode === "edit";

  const titleSlug = useAutoSlug(
    initialPost?.title ?? "",
    initialPost?.slug ?? "",
  );
  const [categoryId, setCategoryId] = useState(
    initialPost?.blog_category_id ? String(initialPost.blog_category_id) : "",
  );
  const [categoryError, setCategoryError] = useState("");
  const [status, setStatus] = useState<BlogPostStatus>(
    initialPost?.status ?? "draft",
  );
  const [scheduledAt, setScheduledAt] = useState(
    toDateTimeLocalValue(initialPost?.scheduled_at),
  );
  const [scheduleError, setScheduleError] = useState("");
  const [content, setContent] = useState(initialPost?.content ?? "");
  const [contentError, setContentError] = useState("");
  const [selectedTags, setSelectedTags] = useState<TagOption[]>(() =>
    toTagOptions(initialPost),
  );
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

  const groupedCategoryOptions = useMemo(
    () =>
      buildBlogCategorySelectOptions(categories, {
        valueBy: "id",
        maxLevels: 3,
      }),
    [categories],
  );

  const effectiveCategoryId =
    categoryId || (!isEdit && categories[0] ? String(categories[0].id) : "");

  const handleThumbnailChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (thumbnailPreview) URL.revokeObjectURL(thumbnailPreview);
    setThumbnailFile(file);
    setThumbnailPreview(file ? URL.createObjectURL(file) : null);
  };

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (imagePreview) URL.revokeObjectURL(imagePreview);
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
    if (!isEdit && !thumbnailFile) {
      setThumbnailError("Choose a thumbnail image for the new post.");
      return;
    }

    let resolvedScheduledAt: string | null = null;
    if (status === "scheduled") {
      if (!scheduledAt.trim()) {
        setScheduleError("Choose a future publication date and time.");
        return;
      }
      const parsed = new Date(scheduledAt);
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
        setScheduleError("Scheduled date and time must be in the future.");
        return;
      }
      resolvedScheduledAt = parsed.toISOString();
    }

    const thumbnailDimensions = validateImageDimensions(
      thumbnailWidth,
      thumbnailHeight,
      { width: "Thumbnail width", height: "Thumbnail height" },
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
    setScheduleError("");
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
      author_id: showAuthorSelect ? Number(values.get("author_id")) || null : null,
      excerpt: String(values.get("excerpt") ?? "").trim(),
      content,
      sort_order: Number(values.get("sort_order") ?? 0),
      tag_ids: selectedTags.slice(0, MAX_POST_TAGS).map((tag) => tag.id),
      canonical_url: String(values.get("canonical_url") ?? "").trim() || null,
      meta_title: String(values.get("meta_title") ?? "").trim() || null,
      meta_description:
        String(values.get("meta_description") ?? "").trim() || null,
      thumbnail: initialPost?.thumbnail ?? null,
      image: initialPost?.image ?? null,
      thumbnailFile,
      imageFile,
      thumbnailWidth: thumbnailDimensions.width,
      thumbnailHeight: thumbnailDimensions.height,
      imageWidth: featureDimensions.width,
      imageHeight: featureDimensions.height,
      status,
      scheduled_at: resolvedScheduledAt,
    };

    if (isEdit && initialPost) {
      onUpdatePost(
        { id: initialPost.id, ...payload },
        { onSuccess: () => router.push(backHref) },
      );
    } else {
      onCreatePost(payload, {
        onSuccess: () => router.push(backHref),
      });
    }
  };

  const mutationError = createError ?? updateError;
  const fieldErrors = mutationError
    ? parseApiError(mutationError, "Unable to save the post.").fieldErrors
    : {};

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 text-sm font-semibold text-foreground-muted transition hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>
      </div>

      <BlogPageHeader
        title={isEdit ? "Edit post" : "Create post"}
        description={
          isEdit
            ? "Update article copy, media, categories, and tags."
            : "Write, schedule, or publish a new article for your readers."
        }
        action={
          viewPostHref ? (
            <Link
              href={viewPostHref}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-foreground transition hover:bg-background-alt"
            >
              <Eye className="h-4 w-4" />
              View post
            </Link>
          ) : undefined
        }
      />

      {categoriesError ? (
        <DocsError
          error={categoriesError}
          fallback="Unable to load blog categories."
        />
      ) : null}

      {categories.length === 0 && !categoriesLoading && !categoriesError && (
        <p className="rounded-xl border border-secondary/30 bg-secondary/5 px-4 py-3 text-sm text-foreground-muted">
          Add a blog category before creating a post.
        </p>
      )}

      {mutationError ? (
        <DocsError
          error={mutationError}
          fallback="Unable to save the post."
          scrollIntoViewOnChange
        />
      ) : null}

      <DocsPanel>
        <form onSubmit={submit} className="space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Title</span>
              <input
                required
                maxLength={255}
                value={titleSlug.source}
                onChange={(event) =>
                  titleSlug.handleSourceChange(event.target.value)
                }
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
                onChange={(event) =>
                  titleSlug.handleSlugChange(event.target.value)
                }
                className={inputClassName}
                placeholder="building-with-swiftpy"
              />
              <DocsFieldError message={fieldErrors.slug} />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {showAuthorSelect && (
              <label className="block space-y-1.5 sm:col-span-3">
                <span className="text-sm font-medium">Author</span>
                <select
                  key={`${initialPost?.id ?? "new"}-${authors.length}`}
                  name="author_id"
                  defaultValue={initialPost?.author_id ?? ""}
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
            )}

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
                value={status}
                onChange={(event) => {
                  const next = event.target.value as BlogPostStatus;
                  setStatus(next);
                  if (next !== "scheduled") setScheduleError("");
                }}
                className={inputClassName}
              >
                {POST_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {item.charAt(0).toUpperCase() + item.slice(1)}
                  </option>
                ))}
              </select>
              <DocsFieldError message={fieldErrors.status} />
            </label>
          </div>

          {status === "scheduled" && (
            <label className="block space-y-1.5 rounded-xl border border-secondary/30 bg-secondary/5 p-4">
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                <CalendarClock className="h-4 w-4 text-secondary" />
                Scheduled publication date &amp; time
              </span>
              <input
                type="datetime-local"
                name="scheduled_at"
                required
                value={scheduledAt}
                onChange={(event) => {
                  setScheduledAt(event.target.value);
                  if (event.target.value) setScheduleError("");
                }}
                className={inputClassName}
              />
              <DocsFieldError
                message={scheduleError || fieldErrors.scheduled_at}
              />
            </label>
          )}

          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Excerpt</span>
            <textarea
              key={`excerpt-${initialPost?.id ?? "new"}`}
              name="excerpt"
              required
              maxLength={255}
              rows={2}
              defaultValue={initialPost?.excerpt ?? ""}
              className={inputClassName}
              placeholder="A short summary for the post listing"
            />
            <DocsFieldError message={fieldErrors.excerpt} />
          </label>

          <div className="space-y-1.5">
            <span className="block text-sm font-medium">Content</span>
            <RichTextEditor
              key={`blog-post-content-${initialPost?.id ?? "new"}`}
              value={content}
              onChange={setContent}
              onUploadImage={onUploadEditorImage}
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
                  required={!isEdit}
                  className="block w-full text-sm text-foreground-muted file:mr-3 file:rounded-lg file:border-0 file:bg-background-alt file:px-3 file:py-2 file:text-xs file:font-semibold file:text-foreground"
                />
              </label>
              {(thumbnailPreview ||
                resolvePublicStorageUrl(initialPost?.thumbnail)) && (
                <img
                  src={
                    thumbnailPreview ??
                    resolvePublicStorageUrl(initialPost?.thumbnail) ??
                    ""
                  }
                  alt="Thumbnail preview"
                  className="h-24 w-40 rounded-lg border border-border object-cover"
                />
              )}
              <p className="text-xs text-foreground-muted">
                JPG, PNG, WebP, or GIF up to 2 MB · Converted to WebP. Required
                for new posts.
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
                heightError={
                  thumbnailHeightError || fieldErrors.thumbnail_height
                }
              />
            </div>

            <div className="space-y-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">
                  Feature image (optional)
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleImageChange}
                  className="block w-full text-sm text-foreground-muted file:mr-3 file:rounded-lg file:border-0 file:bg-background-alt file:px-3 file:py-2 file:text-xs file:font-semibold file:text-foreground"
                />
              </label>
              {(imagePreview ||
                resolvePublicStorageUrl(initialPost?.image)) && (
                <img
                  src={
                    imagePreview ??
                    resolvePublicStorageUrl(initialPost?.image) ??
                    ""
                  }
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

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <TagInput
                id="post-tags-input"
                label="Tags"
                value={selectedTags}
                onChange={(next) => setSelectedTags(next.slice(0, MAX_POST_TAGS))}
                suggestions={tagPicker.suggestions}
                query={tagPicker.query}
                onQueryChange={tagPicker.setQuery}
                onCreateTag={tagPicker.createTagOption}
                isLoading={tagPicker.isLoading}
                isCreating={tagPicker.isCreating}
                searchError={tagPicker.searchError}
                maxTags={MAX_POST_TAGS}
                placeholder="Search existing tags or create new..."
                helperText="Select up to 5 database tags for this post."
                error={fieldErrors.tag_ids}
              />
            </div>

            <label className="block space-y-1.5">
              <span className="block text-xs font-semibold tracking-wide text-foreground">
                Sort order
              </span>
              <input
                key={`sort-${initialPost?.id ?? "new"}`}
                name="sort_order"
                type="number"
                min={0}
                defaultValue={initialPost?.sort_order ?? 0}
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
                  key={`canonical-${initialPost?.id ?? "new"}`}
                  name="canonical_url"
                  type="url"
                  maxLength={255}
                  defaultValue={initialPost?.canonical_url ?? ""}
                  className={inputClassName}
                  placeholder="https://example.com/blog/post"
                />
                <DocsFieldError message={fieldErrors.canonical_url} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Meta title</span>
                <input
                  key={`meta-title-${initialPost?.id ?? "new"}`}
                  name="meta_title"
                  maxLength={255}
                  defaultValue={initialPost?.meta_title ?? ""}
                  className={inputClassName}
                />
                <DocsFieldError message={fieldErrors.meta_title} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Meta description</span>
                <textarea
                  key={`meta-desc-${initialPost?.id ?? "new"}`}
                  name="meta_description"
                  rows={3}
                  defaultValue={initialPost?.meta_description ?? ""}
                  className={inputClassName}
                />
                <DocsFieldError message={fieldErrors.meta_description} />
              </label>
            </div>
          </details>

          <FormActions
            onCancel={() => router.push(backHref)}
            pending={createPending || updatePending}
            submitLabel={isEdit ? "Update post" : "Create post"}
          />
        </form>
      </DocsPanel>
    </div>
  );
}

export default function BlogPostForm({
  mode,
  initialPost = null,
}: {
  mode: "create" | "edit";
  initialPost?: BlogPost | null;
}) {
  const { createPost, updatePost } = useBlogPosts();
  const {
    categories,
    isLoading: categoriesLoading,
    error: categoriesError,
  } = useBlogCategories();
  const { authors } = useBlogAuthors();
  const tagPicker = useBlogTagInput();

  return (
    <BlogPostFormView
      mode={mode}
      initialPost={initialPost}
      backHref="/admin/blog/posts"
      backLabel="All posts"
      viewPostHref={
        mode === "edit" && initialPost
          ? `/admin/blog/posts/${initialPost.id}`
          : undefined
      }
      showAuthorSelect
      authors={authors}
      categories={categories}
      categoriesLoading={categoriesLoading}
      categoriesError={categoriesError}
      tagPicker={tagPicker}
      onCreatePost={(payload, callbacks) =>
        createPost.mutate(payload, callbacks)
      }
      onUpdatePost={(payload, callbacks) =>
        updatePost.mutate(payload, callbacks)
      }
      createPending={createPost.isPending}
      updatePending={updatePost.isPending}
      createError={createPost.error}
      updateError={updatePost.error}
    />
  );
}
