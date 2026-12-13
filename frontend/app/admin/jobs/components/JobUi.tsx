"use client";

import type { ReactNode } from "react";
import {
  DocsError,
  DocsFieldError,
  DocsModal,
  DocsPanel,
  DocsStatus,
  FormActions,
  inputClassName,
} from "@/app/admin/docs/components/DocsUi";
import type { JobEmploymentType, JobStatus, JobWorkMode } from "../types/job.type";

export {
  DocsError,
  DocsFieldError,
  DocsModal,
  DocsPanel,
  DocsStatus,
  FormActions,
  inputClassName,
};

export function JobPageHeader({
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
          Careers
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

export const JOB_WORK_MODES: JobWorkMode[] = ["remote", "hybrid", "onsite"];

export const JOB_EMPLOYMENT_TYPES: JobEmploymentType[] = [
  "full_time",
  "part_time",
  "contract",
  "internship",
  "freelance",
];

export const JOB_STATUSES: JobStatus[] = ["draft", "published", "closed"];

export function JobStatusBadge({ status }: { status: JobStatus }) {
  const styles: Record<JobStatus, string> = {
    published: "bg-accent/15 text-accent",
    draft: "bg-secondary/15 text-secondary",
    closed: "bg-foreground-muted/15 text-foreground-muted",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${styles[status] ?? styles.draft}`}
    >
      {status}
    </span>
  );
}
