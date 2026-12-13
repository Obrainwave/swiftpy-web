"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import {
  DocsError,
  DocsFieldError,
  DocsModal,
  DocsPanel,
  FormActions,
  inputClassName,
} from "@/app/admin/docs/components/DocsUi";

export { DocsError, DocsFieldError, DocsModal, DocsPanel, FormActions, inputClassName };

export function BlogDrawer({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-black/50 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="blog-drawer-title"
        className="flex h-full w-full max-w-3xl flex-col border-l border-border bg-surface shadow-2xl"
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div className="min-w-0">
            <h2 id="blog-drawer-title" className="text-lg font-bold text-foreground">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-sm text-foreground-muted">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </aside>
    </div>
  );
}

export function BlogPageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          Blog management
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
          {title}
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function BlogStatus({ status }: { status: string }) {
  const styles: Record<string, string> = {
    published: "bg-accent/10 text-accent",
    scheduled: "bg-primary/10 text-primary",
    draft: "bg-secondary/10 text-secondary",
    archived: "bg-background-alt text-foreground-muted",
  };
  const label = status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
        styles[status] ?? styles.archived
      }`}
    >
      {label}
    </span>
  );
}

export function BlogActiveStatus({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
        active
          ? "bg-accent/10 text-accent"
          : "bg-background-alt text-foreground-muted"
      }`}
    >
      {active ? "Active" : "Inactive"}
    </span>
  );
}

export function BlogCommentStatus({ approved }: { approved: boolean }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
        approved
          ? "bg-accent/10 text-accent"
          : "bg-secondary/10 text-secondary"
      }`}
    >
      {approved ? "Approved" : "Pending"}
    </span>
  );
}
