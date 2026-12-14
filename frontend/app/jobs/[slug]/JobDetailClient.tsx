"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import { isAxiosError } from "axios";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  ExternalLink,
  Mail,
  MapPin,
  Sparkles,
} from "lucide-react";
import { PublishedRichContent } from "@/app/components/editor/PublishedRichContent";
import { usePublicJob } from "../hooks/useJobs";
import {
  formatEmploymentType,
  formatJobDate,
  formatWorkMode,
  isSafeExternalUrl,
} from "@/lib/jobs/format";

export default function JobDetailClient({ slug }: { slug: string }) {
  const jobQuery = usePublicJob(slug);
  const job = jobQuery.data;

  if (jobQuery.isLoading) {
    return (
      <p
        role="status"
        className="mx-auto max-w-5xl px-4 py-12 text-sm text-foreground-muted"
      >
        Loading role details...
      </p>
    );
  }

  if (jobQuery.isError) {
    if (isAxiosError(jobQuery.error) && jobQuery.error.response?.status === 404) {
      notFound();
    }
    return (
      <div
        role="alert"
        className="mx-auto max-w-5xl px-4 py-12 text-sm text-foreground"
      >
        Could not load this job listing.{" "}
        <button
          type="button"
          className="text-primary underline cursor-pointer"
          onClick={() => jobQuery.refetch()}
        >
          Try again
        </button>
      </div>
    );
  }

  if (!job) {
    return (
      <p
        role="alert"
        className="mx-auto max-w-5xl px-4 py-12 text-sm text-foreground"
      >
        Job details are unavailable.
      </p>
    );
  }

  const hasExternal = isSafeExternalUrl(job.external_url);
  const deadline = formatJobDate(job.application_deadline);

  return (
    <div className="w-full bg-background">
      <title>{`${job.title} - Careers at SwiftPY`}</title>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          href="/#open-roles"
          className="inline-flex items-center gap-2 text-sm font-semibold text-foreground-muted transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to open roles
        </Link>

        <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <article className="min-w-0 space-y-6">
            <header className="space-y-4 border-b border-border pb-6">
              <div className="flex flex-wrap items-center gap-2">
                {job.category && (
                  <span className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                    {job.category.name}
                  </span>
                )}
                <span className="inline-flex rounded-full border border-border bg-background-alt px-3 py-1 text-xs font-semibold text-foreground-muted">
                  {formatWorkMode(job.work_mode)}
                </span>
                <span className="inline-flex rounded-full border border-border bg-background-alt px-3 py-1 text-xs font-semibold text-foreground-muted">
                  {formatEmploymentType(job.employment_type)}
                </span>
                {job.is_featured && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-secondary/30 bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
                    <Sparkles className="h-3.5 w-3.5" />
                    Featured
                  </span>
                )}
              </div>

              <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                {job.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-foreground-muted">
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <Building2 className="h-4 w-4 text-secondary" />
                  {job.company_name}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-primary" />
                  {job.location}
                </span>
                {job.experience_level && (
                  <span className="inline-flex items-center gap-1.5">
                    <Briefcase className="h-4 w-4 text-foreground-muted" />
                    {job.experience_level}
                  </span>
                )}
              </div>

              <p className="rounded-xl border border-border bg-surface p-4 text-sm leading-relaxed text-foreground-muted sm:text-base">
                {job.summary}
              </p>
            </header>

            {job.description ? (
              <PublishedRichContent
                markdown={job.description}
                keyPrefix="job-detail"
                withHeadingIds
              />
            ) : (
              <p className="text-sm text-foreground-muted">
                No extended description was provided for this role.
              </p>
            )}
          </article>

          <aside className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-xs lg:sticky lg:top-24">
            <h2 className="text-base font-bold text-foreground">
              Role Snapshot
            </h2>
            <dl className="space-y-3 border-y border-border py-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-foreground-muted">Company</dt>
                <dd className="font-semibold text-foreground">
                  {job.company_name}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-foreground-muted">Location</dt>
                <dd className="font-semibold text-foreground">
                  {job.location}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-foreground-muted">Work mode</dt>
                <dd className="font-semibold text-foreground">
                  {formatWorkMode(job.work_mode)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-foreground-muted">Type</dt>
                <dd className="font-semibold text-foreground">
                  {formatEmploymentType(job.employment_type)}
                </dd>
              </div>
              {job.salary_range && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-foreground-muted">Compensation</dt>
                  <dd className="font-mono text-xs font-semibold text-foreground">
                    {job.salary_range}
                  </dd>
                </div>
              )}
              {deadline && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="inline-flex items-center gap-1 text-foreground-muted">
                    <Calendar className="h-3.5 w-3.5" />
                    Deadline
                  </dt>
                  <dd className="font-semibold text-foreground">{deadline}</dd>
                </div>
              )}
            </dl>

            <div className="space-y-2.5 pt-1">
              {hasExternal && job.external_url ? (
                <a
                  href={job.external_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary/90"
                >
                  Apply on external site
                  <ExternalLink className="h-4 w-4" />
                </a>
              ) : job.application_email ? (
                <a
                  href={`mailto:${job.application_email}?subject=${encodeURIComponent(`Application: ${job.title}`)}`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary/90"
                >
                  <Mail className="h-4 w-4" />
                  Apply via email
                </a>
              ) : (
                <p className="rounded-lg border border-border bg-background-alt px-3.5 py-2.5 text-xs text-foreground-muted">
                  Review the description for full application instructions.
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
