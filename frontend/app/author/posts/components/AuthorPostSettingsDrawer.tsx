"use client";

import { useEffect, type ChangeEvent } from "react";
import { RefreshCw, X } from "lucide-react";
import { ImageDimensionsFields } from "@/app/components/form/ImageDimensionsFields";
import { SearchableGroupedSelect } from "@/app/components/form/SearchableGroupedSelect";
import { TagInput, type TagOption } from "@/app/components/form/TagInput";
import type { BlogPostFormTagPicker } from "@/app/admin/blog/posts/components/BlogPostForm";
import { DocsFieldError, inputClassName } from "../../components/AuthorUi";
import type { BlogCategory } from "../../types/author-dashboard.type";
import type { GroupedSelectOption } from "@/lib/form/grouped-select";
import { resolvePublicStorageUrl } from "@/lib/docs/group-icons";

export interface AuthorPostSettingsState {
  categoryId: string;
  slug: string;
  excerpt: string;
  sortOrder: number;
  canonicalUrl: string;
  metaTitle: string;
  metaDescription: string;
  selectedTags: TagOption[];
  thumbnailFile: File | null;
  imageFile: File | null;
  thumbnailPreview: string | null;
  imagePreview: string | null;
  existingThumbnail: string | null;
  existingImage: string | null;
  thumbnailWidth: string;
  thumbnailHeight: string;
  imageWidth: string;
  imageHeight: string;
}

interface AuthorPostSettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  categories: BlogCategory[];
  categoryOptions: GroupedSelectOption[];
  categoriesLoading: boolean;
  categoriesError: unknown;
  tagPicker: BlogPostFormTagPicker;
  settings: AuthorPostSettingsState;
  onChange: (patch: Partial<AuthorPostSettingsState>) => void;
  onRegenerateSlug: () => void;
  errors?: {
    category?: string;
    thumbnail?: string;
    thumbnailWidth?: string;
    thumbnailHeight?: string;
    imageWidth?: string;
    imageHeight?: string;
  };
}

export function AuthorPostSettingsDrawer({
  open,
  onClose,
  categoryOptions,
  categoriesLoading,
  categoriesError,
  tagPicker,
  settings,
  onChange,
  onRegenerateSlug,
  errors,
}: AuthorPostSettingsDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const resolvedExistingThumbnail = resolvePublicStorageUrl(
    settings.existingThumbnail,
  );
  const resolvedExistingImage = resolvePublicStorageUrl(settings.existingImage);

  const handleFile = (
    event: ChangeEvent<HTMLInputElement>,
    field: "thumbnail" | "image",
  ) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    const preview = URL.createObjectURL(file);
    if (field === "thumbnail") {
      onChange({ thumbnailFile: file, thumbnailPreview: preview });
    } else {
      onChange({ imageFile: file, imagePreview: preview });
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-black/45 backdrop-blur-xs"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Post settings"
        className="flex h-full w-full max-w-lg flex-col border-l border-border bg-surface shadow-2xl"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Post Settings
            </h2>
            <p className="text-xs text-foreground-muted">
              Category, cover art, tags, URL slug, and SEO metadata.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm">
          <div className="space-y-1.5">
            <label className="block font-medium text-foreground">
              Category <span className="text-primary">*</span>
            </label>
            <SearchableGroupedSelect
              options={categoryOptions}
              value={settings.categoryId}
              onChange={(value) => onChange({ categoryId: value })}
              placeholder={
                categoriesLoading ? "Loading categories..." : "Select category"
              }
              disabled={categoriesLoading || Boolean(categoriesError)}
            />
            <DocsFieldError message={errors?.category} />
          </div>

          <TagInput
            label="Tags (up to 5)"
            value={settings.selectedTags}
            onChange={(next) => onChange({ selectedTags: next })}
            suggestions={tagPicker.suggestions}
            query={tagPicker.query}
            onQueryChange={tagPicker.setQuery}
            onCreateTag={tagPicker.createTagOption}
            isLoading={tagPicker.isLoading}
            isCreating={tagPicker.isCreating}
            searchError={tagPicker.searchError}
            maxTags={5}
            placeholder="Search or add up to 5 tags..."
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="author-post-slug"
                className="font-medium text-foreground"
              >
                URL Slug
              </label>
              <button
                type="button"
                onClick={onRegenerateSlug}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <RefreshCw className="h-3 w-3" />
                Regenerate from title
              </button>
            </div>
            <input
              id="author-post-slug"
              value={settings.slug}
              onChange={(event) => onChange({ slug: event.target.value })}
              placeholder="auto-generated-from-title"
              className={inputClassName}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="author-post-excerpt"
              className="block font-medium text-foreground"
            >
              Excerpt / Email Summary
            </label>
            <textarea
              id="author-post-excerpt"
              rows={3}
              maxLength={255}
              value={settings.excerpt}
              onChange={(event) => onChange({ excerpt: event.target.value })}
              placeholder="Optional short teaser (auto-derived from subtitle or body on publish if empty)"
              className={inputClassName}
            />
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-background-alt/60 p-4">
            <label className="block font-medium text-foreground">
              Cover Thumbnail
            </label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(event) => handleFile(event, "thumbnail")}
              className="block w-full text-xs text-foreground-muted file:mr-3 file:rounded-lg file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-foreground hover:file:bg-background-alt"
            />
            <DocsFieldError message={errors?.thumbnail} />
            {(settings.thumbnailPreview || resolvedExistingThumbnail) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.thumbnailPreview || resolvedExistingThumbnail || ""}
                alt="Cover thumbnail preview"
                className="mt-2 h-32 w-full rounded-lg border border-border object-cover"
              />
            )}
            <ImageDimensionsFields
              width={settings.thumbnailWidth}
              height={settings.thumbnailHeight}
              onWidthChange={(val) => onChange({ thumbnailWidth: val })}
              onHeightChange={(val) => onChange({ thumbnailHeight: val })}
              widthError={errors?.thumbnailWidth}
              heightError={errors?.thumbnailHeight}
            />
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-background-alt/60 p-4">
            <label className="block font-medium text-foreground">
              Featured Banner Image (optional)
            </label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(event) => handleFile(event, "image")}
              className="block w-full text-xs text-foreground-muted file:mr-3 file:rounded-lg file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-foreground hover:file:bg-background-alt"
            />
            {(settings.imagePreview || resolvedExistingImage) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.imagePreview || resolvedExistingImage || ""}
                alt="Featured hero preview"
                className="mt-2 h-32 w-full rounded-lg border border-border object-cover"
              />
            )}
            <ImageDimensionsFields
              width={settings.imageWidth}
              height={settings.imageHeight}
              onWidthChange={(val) => onChange({ imageWidth: val })}
              onHeightChange={(val) => onChange({ imageHeight: val })}
              widthError={errors?.imageWidth}
              heightError={errors?.imageHeight}
            />
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground-muted">
              SEO & Display
            </h3>
            <div className="space-y-1">
              <label
                htmlFor="author-post-canonical"
                className="text-xs font-medium text-foreground"
              >
                Canonical URL
              </label>
              <input
                id="author-post-canonical"
                value={settings.canonicalUrl}
                onChange={(event) =>
                  onChange({ canonicalUrl: event.target.value })
                }
                placeholder="https://..."
                className={inputClassName}
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="author-post-meta-title"
                className="text-xs font-medium text-foreground"
              >
                Meta Title
              </label>
              <input
                id="author-post-meta-title"
                value={settings.metaTitle}
                onChange={(event) => onChange({ metaTitle: event.target.value })}
                placeholder="Custom search engine title"
                className={inputClassName}
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="author-post-meta-desc"
                className="text-xs font-medium text-foreground"
              >
                Meta Description
              </label>
              <textarea
                id="author-post-meta-desc"
                rows={2}
                value={settings.metaDescription}
                onChange={(event) =>
                  onChange({ metaDescription: event.target.value })
                }
                placeholder="Custom search engine description"
                className={inputClassName}
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="author-post-sort-order"
                className="text-xs font-medium text-foreground"
              >
                Sort Order
              </label>
              <input
                id="author-post-sort-order"
                type="number"
                min={0}
                value={settings.sortOrder}
                onChange={(event) =>
                  onChange({
                    sortOrder: Math.max(0, Number(event.target.value) || 0),
                  })
                }
                className={inputClassName}
              />
            </div>
          </div>
        </div>

        <footer className="flex shrink-0 items-center justify-end border-t border-border bg-background-alt/50 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-foreground px-4 py-2 text-xs font-semibold text-background transition hover:opacity-90"
          >
            Done
          </button>
        </footer>
      </aside>
    </div>
  );
}
