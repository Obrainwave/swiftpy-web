"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  Clock,
  Info,
  Loader2,
  Mail,
  Plus,
  Settings,
  X,
} from "lucide-react";
import RichTextEditor from "@/app/components/editor/RichTextEditor";
import { GradientButton } from "@/app/components/utils/GradientButton";
import type { TagOption } from "@/app/components/form/TagInput";
import { buildBlogCategorySelectOptions } from "@/lib/blog/category-options";
import { validateImageDimensions } from "@/lib/form/image-dimensions";
import { slugify } from "@/lib/utils";
import { parseApiError } from "@/app/api/error";
import { uploadAuthorMediaApi } from "../../api/author.api";
import {
  useAuthorCategories,
  useAuthorPostMutations,
  useAuthorProfile,
  useAuthorSubscribers,
  useAuthorTagInput,
} from "../../hooks/useAuthorDashboard";
import type {
  AuthorBlogPost,
  BlogPostPayload,
  PostCommentPolicy,
  PostVisibility,
} from "../../types/author-dashboard.type";
import { AuthorPostPreviewModal } from "./AuthorPostPreviewModal";
import {
  AuthorPostSettingsDrawer,
  type AuthorPostSettingsState,
} from "./AuthorPostSettingsDrawer";
import { AuthorPublishModal } from "./AuthorPublishModal";

interface AuthorWriterClientProps {
  mode: "create" | "edit";
  initialPost?: AuthorBlogPost | null;
}

function stripRichText(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, " ")
    .replace(/[#*`~>\[\]()_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function AuthorWriterClient({
  mode,
  initialPost = null,
}: AuthorWriterClientProps) {
  const router = useRouter();
  const { profile } = useAuthorProfile();
  const { data: subscribersOverview } = useAuthorSubscribers({
    page: 1,
    perPage: 1,
  });
  const {
    categories,
    isLoading: categoriesLoading,
    error: categoriesError,
  } = useAuthorCategories();
  const tagPicker = useAuthorTagInput();
  const {
    createPost,
    updatePost,
    publishPost,
    enablePaidSubscriptions,
  } = useAuthorPostMutations();

  const [postId, setPostId] = useState<number | null>(initialPost?.id ?? null);
  const [title, setTitle] = useState(initialPost?.title ?? "");
  const [subtitle, setSubtitle] = useState(initialPost?.subtitle ?? "");
  const [content, setContent] = useState(initialPost?.content ?? "");
  const [visibility, setVisibility] = useState<PostVisibility>(
    initialPost?.visibility ?? "everyone",
  );
  const [commentPolicy, setCommentPolicy] = useState<PostCommentPolicy>(
    initialPost?.comment_policy ?? "everyone",
  );

  const [settings, setSettings] = useState<AuthorPostSettingsState>(() => ({
    categoryId: initialPost?.blog_category_id
      ? String(initialPost.blog_category_id)
      : "",
    slug: initialPost?.slug ?? "",
    excerpt: initialPost?.excerpt ?? "",
    sortOrder: initialPost?.sort_order ?? 0,
    canonicalUrl: initialPost?.canonical_url ?? "",
    metaTitle: initialPost?.meta_title ?? "",
    metaDescription: initialPost?.meta_description ?? "",
    selectedTags: (initialPost?.tags ?? []).slice(0, 5).map((tag) => ({
      id: tag.id,
      name: tag.name,
      slug: tag.slug,
    })),
    thumbnailFile: null,
    imageFile: null,
    thumbnailPreview: null,
    imagePreview: null,
    existingThumbnail: initialPost?.thumbnail ?? null,
    existingImage: initialPost?.image ?? null,
    thumbnailWidth: "",
    thumbnailHeight: "",
    imageWidth: "",
    imageHeight: "",
  }));

  const [saveState, setSaveState] = useState<
    "idle" | "saving" | "saved" | "error"
  >(initialPost ? "saved" : "idle");
  const [saveMessage, setSaveMessage] = useState("");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(
    initialPost?.updated_at ?? null,
  );
  const [showEmailBanner, setShowEmailBanner] = useState(false);
  const [showAuthorChip, setShowAuthorChip] = useState(true);
  const [showHistoryPopover, setShowHistoryPopover] = useState(false);
  const [showInfoPopover, setShowInfoPopover] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishModalOpen, setPublishModalOpen] = useState(false);

  const slugManuallyEditedRef = useRef(Boolean(initialPost?.slug));
  const mountedRef = useRef(false);
  const titleRef = useRef<HTMLTextAreaElement>(null);

  const categoryOptions = useMemo(
    () => buildBlogCategorySelectOptions(categories),
    [categories],
  );

  const activeCategoryName = useMemo(
    () =>
      categories.find((c) => String(c.id) === settings.categoryId)?.name ??
      undefined,
    [categories, settings.categoryId],
  );

  const authorDisplayName =
    profile?.display_name || profile?.name || "SwiftPY Author";
  const paidSubscriptionsEnabled = Boolean(
    subscribersOverview?.author?.paid_subscriptions_enabled ??
      profile?.paid_subscriptions_enabled ??
      false,
  );

  const plainStats = useMemo(() => {
    const plain = stripRichText(content);
    const words = plain ? plain.split(/\s+/).length : 0;
    const mins = Math.max(1, Math.round(words / 200));
    return {
      words,
      characters: plain.length,
      readTime: words === 0 ? "0 min read" : `${mins} min read`,
    };
  }, [content]);

  const buildPayload = useCallback(
    (overrideCategoryId?: string): BlogPostPayload => {
      const thumbDims = validateImageDimensions(
        settings.thumbnailWidth,
        settings.thumbnailHeight,
      );
      const imageDims = validateImageDimensions(
        settings.imageWidth,
        settings.imageHeight,
      );
      const resolvedCat = overrideCategoryId ?? settings.categoryId;
      return {
        title: title.trim(),
        subtitle: subtitle.trim() || null,
        slug: (settings.slug.trim() || slugify(title)).trim(),
        blog_category_id: resolvedCat ? Number(resolvedCat) : null,
        author_id: null,
        excerpt: settings.excerpt.trim(),
        content,
        sort_order: settings.sortOrder,
        tag_ids: settings.selectedTags.map((t: TagOption) => t.id),
        canonical_url: settings.canonicalUrl.trim() || null,
        meta_title: settings.metaTitle.trim() || null,
        meta_description: settings.metaDescription.trim() || null,
        thumbnail: settings.existingThumbnail,
        image: settings.existingImage,
        thumbnailFile: settings.thumbnailFile,
        imageFile: settings.imageFile,
        thumbnailWidth: thumbDims.hasError ? null : thumbDims.width,
        thumbnailHeight: thumbDims.hasError ? null : thumbDims.height,
        imageWidth: imageDims.hasError ? null : imageDims.width,
        imageHeight: imageDims.hasError ? null : imageDims.height,
        visibility,
        comment_policy: commentPolicy,
        status: initialPost?.status ?? "draft",
        scheduled_at: initialPost?.scheduled_at ?? null,
      };
    },
    [
      title,
      subtitle,
      content,
      settings,
      visibility,
      commentPolicy,
      initialPost?.status,
      initialPost?.scheduled_at,
    ],
  );

  const persistDraft = useCallback(
    async (overrideCategoryId?: string): Promise<number | null> => {
      if (!title.trim()) {
        return postId;
      }
      setSaveState("saving");
      setSaveMessage("");
      try {
        const payload = buildPayload(overrideCategoryId);
        if (postId === null) {
          const created = await createPost.mutateAsync(payload);
          setPostId(created.id);
          setSettings((prev) => ({
            ...prev,
            slug: created.slug || prev.slug,
            existingThumbnail: created.thumbnail ?? prev.existingThumbnail,
            existingImage: created.image ?? prev.existingImage,
            thumbnailFile: null,
            imageFile: null,
          }));
          setSaveState("saved");
          setLastSavedAt(created.updated_at || new Date().toISOString());
          if (typeof window !== "undefined") {
            window.history.replaceState(
              null,
              "",
              `/author/posts/${created.id}/edit`,
            );
          }
          return created.id;
        }
        const updated = await updatePost.mutateAsync({
          id: postId,
          ...payload,
        });
        setSettings((prev) => ({
          ...prev,
          slug: updated.slug || prev.slug,
          existingThumbnail: updated.thumbnail ?? prev.existingThumbnail,
          existingImage: updated.image ?? prev.existingImage,
          thumbnailFile: null,
          imageFile: null,
        }));
        setSaveState("saved");
        setLastSavedAt(updated.updated_at || new Date().toISOString());
        return updated.id;
      } catch (err) {
        setSaveState("error");
        setSaveMessage(parseApiError(err, "Autosave failed").message);
        return null;
      }
    },
    [title, postId, buildPayload, createPost, updatePost],
  );

  // Debounced autosave (2.5s after edits) once title is present.
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (!title.trim()) {
      return;
    }
    const timer = window.setTimeout(() => {
      void persistDraft();
    }, 2500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    title,
    subtitle,
    content,
    settings.categoryId,
    settings.slug,
    settings.excerpt,
    settings.canonicalUrl,
    settings.metaTitle,
    settings.metaDescription,
    settings.sortOrder,
    settings.selectedTags,
    settings.thumbnailFile,
    settings.imageFile,
    visibility,
    commentPolicy,
  ]);

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    if (!slugManuallyEditedRef.current) {
      setSettings((prev) => ({ ...prev, slug: slugify(nextTitle) }));
    }
    if (titleRef.current) {
      titleRef.current.style.height = "auto";
      titleRef.current.style.height = `${titleRef.current.scrollHeight}px`;
    }
  };

  const handleContinue = async () => {
    if (!title.trim()) {
      setSaveState("error");
      setSaveMessage("Add a post title before publishing.");
      titleRef.current?.focus();
      return;
    }
    const savedId = await persistDraft();
    if (savedId !== null) {
      setPublishModalOpen(true);
    }
  };

  const handlePublish = async (options: {
    visibility: PostVisibility;
    commentPolicy: PostCommentPolicy;
    scheduleForLater: boolean;
    scheduledAt: string | null;
    sendEmail: boolean;
    categoryId: string;
  }) => {
    const activeId = await persistDraft(options.categoryId);
    if (!activeId) return;

    await publishPost.mutateAsync({
      id: activeId,
      visibility: options.visibility,
      comment_policy: options.commentPolicy,
      schedule_for_later: options.scheduleForLater,
      scheduled_at: options.scheduledAt,
      send_email: options.sendEmail,
      blog_category_id: options.categoryId ? Number(options.categoryId) : null,
      excerpt: settings.excerpt.trim() || null,
      subtitle: subtitle.trim() || null,
    });
    setPublishModalOpen(false);
    router.push("/author");
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-background text-foreground">
      {/* Top Distraction-Free Action Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-background/95 px-4 backdrop-blur sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/author"
            aria-label="Back to Author Studio"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>

          <div
            role="status"
            title={saveMessage || undefined}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground-muted"
          >
            {saveState === "saving" ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin text-primary" />
                <span>Saving...</span>
              </>
            ) : saveState === "error" ? (
              <>
                <span className="h-2 w-2 rounded-full bg-red-500" />
                <span className="text-red-600 dark:text-red-400">
                  {saveMessage || "Save error"}
                </span>
              </>
            ) : saveState === "saved" ? (
              <>
                <span className="h-2 w-2 rounded-full bg-accent" />
                <span className="text-foreground">Saved</span>
              </>
            ) : (
              <>
                <span className="h-2 w-2 rounded-full bg-foreground-muted/40" />
                <span>{mode === "create" ? "Draft" : "Saved"}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="rounded-lg border border-border bg-background-alt px-3.5 py-1.5 text-sm font-medium text-foreground transition hover:bg-surface"
          >
            Preview
          </button>
          <GradientButton
            type="button"
            size="sm"
            rounded="md"
            onClick={() => void handleContinue()}
            disabled={createPost.isPending || updatePost.isPending}
            className="!px-4 !py-1.5 !text-sm"
          >
            Continue
          </GradientButton>
        </div>
      </header>

      {/* Centered Formatting Toolbar + Editorial Writing Canvas */}
      <div className="flex-1">
        <RichTextEditor
          variant="editorial"
          value={content}
          onChange={setContent}
          placeholder="Start writing..."
          onUploadImage={uploadAuthorMediaApi}
          headerSlot={
            <div className="space-y-3 pb-2">
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowEmailBanner((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Email header / footer</span>
                </button>
                {showEmailBanner && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background-alt px-4 py-2.5 text-xs text-foreground-muted">
                    <span>
                      Subscribers receive your title, subtitle, and excerpt in their inbox when you send this post.
                    </span>
                    <button
                      type="button"
                      onClick={() => setSettingsOpen(true)}
                      className="shrink-0 font-semibold text-primary hover:underline"
                    >
                      Edit excerpt
                    </button>
                  </div>
                )}
              </div>

              <textarea
                ref={titleRef}
                rows={1}
                value={title}
                maxLength={255}
                onChange={(event) => handleTitleChange(event.target.value)}
                placeholder="Title"
                aria-label="Post title"
                className="w-full resize-none overflow-hidden border-0 bg-transparent text-3xl font-bold tracking-tight text-foreground placeholder:text-foreground-muted/45 focus:outline-none sm:text-4xl"
              />

              <input
                type="text"
                value={subtitle}
                maxLength={255}
                onChange={(event) => setSubtitle(event.target.value)}
                placeholder="Add a subtitle..."
                aria-label="Post subtitle"
                className="w-full border-0 bg-transparent text-lg font-normal text-foreground-muted placeholder:text-foreground-muted/50 focus:outline-none sm:text-xl"
              />

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {showAuthorChip && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background-alt px-3 py-1 text-xs font-medium text-foreground">
                    <span>{authorDisplayName}</span>
                    <button
                      type="button"
                      onClick={() => setShowAuthorChip(false)}
                      aria-label="Hide byline pill"
                      className="rounded-full text-foreground-muted hover:text-foreground"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  aria-label="Open category and tags settings"
                  title="Configure category, tags, and cover image"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-background-alt text-foreground-muted transition hover:border-primary/40 hover:text-primary"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                {activeCategoryName && (
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary/15"
                  >
                    {activeCategoryName}
                  </button>
                )}
                {settings.selectedTags.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-foreground-muted hover:border-foreground/30"
                  >
                    {settings.selectedTags.length}{" "}
                    {settings.selectedTags.length === 1 ? "tag" : "tags"}
                  </button>
                )}
              </div>
            </div>
          }
        />
      </div>

      {/* Bottom Sticky Utility Bar */}
      <footer className="sticky bottom-0 z-20 flex items-center justify-between bg-background/90 px-4 py-3 backdrop-blur sm:px-6">
        <div className="relative flex items-center gap-2">
          <button
            type="button"
            aria-label="Save history"
            onClick={() => {
              setShowHistoryPopover((prev) => !prev);
              setShowInfoPopover(false);
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
          >
            <Clock className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Document stats"
            onClick={() => {
              setShowInfoPopover((prev) => !prev);
              setShowHistoryPopover(false);
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
          >
            <Info className="h-4 w-4" />
          </button>

          {showHistoryPopover && (
            <div className="absolute bottom-12 left-0 w-64 rounded-xl border border-border bg-surface p-3 text-xs shadow-lg">
              <p className="font-semibold text-foreground">Draft Status</p>
              <p className="mt-1 text-foreground-muted">
                {lastSavedAt
                  ? `Last saved at ${new Date(lastSavedAt).toLocaleString()}`
                  : "Start typing a title to autosave."}
              </p>
              {settings.slug && (
                <p className="mt-1 truncate text-foreground-muted">
                  Slug: /{settings.slug}
                </p>
              )}
            </div>
          )}

          {showInfoPopover && (
            <div className="absolute bottom-12 left-10 w-56 rounded-xl border border-border bg-surface p-3 text-xs shadow-lg">
              <p className="font-semibold text-foreground">Word Count</p>
              <p className="mt-1 text-foreground-muted">
                {plainStats.words} words · {plainStats.characters} chars
              </p>
              <p className="mt-0.5 text-foreground-muted">
                Estimated: {plainStats.readTime}
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-border bg-background-alt px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-surface"
        >
          <Settings className="h-4 w-4 text-foreground-muted" />
          <span>Settings</span>
        </button>
      </footer>

      <AuthorPostSettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        categories={categories}
        categoryOptions={categoryOptions}
        categoriesLoading={categoriesLoading}
        categoriesError={categoriesError}
        tagPicker={tagPicker}
        settings={settings}
        onChange={(patch) => {
          if (patch.slug !== undefined) {
            slugManuallyEditedRef.current = Boolean(patch.slug.trim());
          }
          setSettings((prev) => ({ ...prev, ...patch }));
        }}
        onRegenerateSlug={() => {
          slugManuallyEditedRef.current = false;
          setSettings((prev) => ({ ...prev, slug: slugify(title) }));
        }}
      />

      <AuthorPostPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={title}
        subtitle={subtitle}
        authorName={authorDisplayName}
        categoryName={activeCategoryName}
        coverUrl={settings.thumbnailPreview ?? settings.existingThumbnail}
        tags={settings.selectedTags}
        content={content}
        visibility={visibility}
      />

      <AuthorPublishModal
        open={publishModalOpen}
        onClose={() => setPublishModalOpen(false)}
        visibility={visibility}
        onVisibilityChange={setVisibility}
        commentPolicy={commentPolicy}
        onCommentPolicyChange={setCommentPolicy}
        paidSubscriptionsEnabled={paidSubscriptionsEnabled}
        monetizationSettings={subscribersOverview?.settings}
        onEnablePaidSubscriptions={async () => {
          await enablePaidSubscriptions.mutateAsync();
        }}
        enablingPaid={enablePaidSubscriptions.isPending}
        enablePaidError={enablePaidSubscriptions.error}
        categoryId={settings.categoryId}
        onCategoryChange={(nextCategory) =>
          setSettings((prev) => ({ ...prev, categoryId: nextCategory }))
        }
        categoryOptions={categoryOptions}
        alreadyEmailed={Boolean(initialPost?.email_sent_at)}
        onPublish={handlePublish}
        isPublishing={publishPost.isPending}
        publishError={publishPost.error}
      />
    </div>
  );
}
