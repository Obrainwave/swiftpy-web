"use client";

import { Clock } from "lucide-react";
import {
  DocsError,
  DocsFieldError,
  DocsPanel,
  FormActions,
  inputClassName,
} from "@/app/admin/docs/components/DocsUi";
import type { BlogPostStatus } from "../types/author-dashboard.type";

export {
  DocsError,
  DocsFieldError,
  DocsPanel,
  FormActions,
  inputClassName,
};

export function formatCompactCount(value: number | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num) || num < 0) return "0";
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  }
  return String(Math.round(num));
}

export function formatAuthorPostDate(value?: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function AuthorStatusPill({ status }: { status: BlogPostStatus }) {
  if (status === "published") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent">
        <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
        Published
      </span>
    );
  }
  if (status === "scheduled") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/15 px-3 py-1 text-xs font-semibold text-secondary">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        Scheduled
      </span>
    );
  }
  if (status === "archived") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-border px-3 py-1 text-xs font-semibold text-foreground-muted">
        <span className="h-1.5 w-1.5 rounded-full bg-foreground-muted" aria-hidden="true" />
        Archived
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground-muted/15 px-3 py-1 text-xs font-semibold text-foreground-muted">
      <span className="h-1.5 w-1.5 rounded-full bg-foreground-muted" aria-hidden="true" />
      Draft
    </span>
  );
}
