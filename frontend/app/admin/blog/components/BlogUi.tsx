"use client";

import type { ReactNode } from "react";
import {
  DocsError,
  DocsFieldError,
  DocsModal,
  DocsPanel,
  FormActions,
  inputClassName,
} from "@/app/admin/docs/components/DocsUi";

export { DocsError, DocsFieldError, DocsModal, DocsPanel, FormActions, inputClassName };

export function BlogPageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action: ReactNode;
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
