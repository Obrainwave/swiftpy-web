"use client";

import { useEffect } from "react";
import { Globe, Lock, Users, X } from "lucide-react";
import { PublishedRichContent } from "@/app/components/editor/PublishedRichContent";
import type { PostVisibility } from "@/app/admin/blog/types/blog.type";
import type { TagOption } from "@/app/components/form/TagInput";
import { resolvePublicStorageUrl } from "@/lib/docs/group-icons";

interface AuthorPostPreviewModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  authorName: string;
  categoryName?: string;
  coverUrl?: string | null;
  tags: TagOption[];
  content: string;
  visibility: PostVisibility;
}

const VISIBILITY_LABELS: Record<
  PostVisibility,
  { label: string; icon: typeof Globe }
> = {
  everyone: { label: "Everyone", icon: Globe },
  subscribers: { label: "Subscribers only", icon: Users },
  paid_subscribers: { label: "Paid subscribers only", icon: Lock },
};

export function AuthorPostPreviewModal({
  open,
  onClose,
  title,
  subtitle,
  authorName,
  categoryName,
  coverUrl,
  tags,
  content,
  visibility,
}: AuthorPostPreviewModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const badge = VISIBILITY_LABELS[visibility];
  const BadgeIcon = badge.icon;
  const resolvedCover = coverUrl ? resolvePublicStorageUrl(coverUrl) ?? coverUrl : null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Article preview"
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-bold text-foreground">Preview</span>
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background-alt px-2.5 py-0.5 text-xs font-medium text-foreground-muted">
              <BadgeIcon className="h-3 w-3" />
              {badge.label}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="rounded-lg p-1.5 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-8 sm:px-10">
          <article className="mx-auto max-w-2xl">
            {categoryName && (
              <span className="inline-flex rounded-md bg-primary/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                {categoryName}
              </span>
            )}
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-foreground">
              {title.trim() || "Untitled post"}
            </h1>
            {subtitle.trim() && (
              <p className="mt-3 text-lg text-foreground-muted">
                {subtitle.trim()}
              </p>
            )}
            <p className="mt-4 text-xs font-semibold text-foreground">
              By {authorName}
            </p>

            {resolvedCover && (
              <div className="mt-6 overflow-hidden rounded-xl border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resolvedCover}
                  alt={title || "Post cover"}
                  className="max-h-72 w-full object-cover"
                />
              </div>
            )}

            <div className="mt-8">
              {content.trim() ? (
                <PublishedRichContent
                  markdown={content}
                  keyPrefix="author-preview"
                  withHeadingIds
                />
              ) : (
                <p className="text-sm italic text-foreground-muted">
                  Nothing written yet.
                </p>
              )}
            </div>

            {tags.length > 0 && (
              <div className="mt-8 flex flex-wrap gap-2 border-t border-border pt-4">
                {tags.map((tag) => (
                  <span
                    key={tag.id}
                    className="rounded-full border border-border bg-background-alt px-3 py-1 text-xs font-medium text-foreground-muted"
                  >
                    {tag.name}
                  </span>
                ))}
              </div>
            )}
          </article>
        </div>
      </section>
    </div>
  );
}
