"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  ExternalLink,
  MapPin,
  Sparkles,
} from "lucide-react";
import {
  usePublicJobCategories,
  usePublicJobs,
} from "@/app/jobs/hooks/useJobs";
import type { PublicJob } from "@/app/jobs/types/job.type";
import {
  formatEmploymentType,
  formatJobDate,
  formatWorkMode,
  isSafeExternalUrl,
} from "@/lib/jobs/format";

function JobCard({ job }: { job: PublicJob }) {
  const hasExternal = isSafeExternalUrl(job.external_url);
  const deadline = formatJobDate(job.application_deadline);

  const cardBody = (
    <div className="flex h-full flex-col justify-between gap-5">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {job.category && (
              <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                {job.category.name}
              </span>
            )}
            <span className="inline-flex items-center rounded-full border border-border bg-background-alt px-2.5 py-0.5 text-xs font-medium text-foreground-muted">
              {formatWorkMode(job.work_mode)}
            </span>
          </div>
          {job.is_featured && (
            <span className="inline-flex items-center gap-1 rounded-full border border-secondary/30 bg-secondary/10 px-2.5 py-0.5 text-[11px] font-semibold text-secondary">
              <Sparkles className="h-3 w-3" />
              Featured
            </span>
          )}
        </div>

        <div>
          <h3 className="text-lg font-bold tracking-tight text-foreground transition-colors group-hover:text-primary">
            {job.title}
          </h3>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-foreground-muted">
            <span className="inline-flex items-center gap-1">
              <Building2 className="h-3.5 w-3.5 text-secondary" />
              {job.company_name}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              {job.location}
            </span>
          </div>
        </div>

        <p className="line-clamp-3 text-sm leading-relaxed text-foreground-muted">
          {job.summary}
        </p>
      </div>

      <div className="space-y-3 border-t border-border pt-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-foreground-muted">
          <span className="inline-flex items-center gap-1 font-medium text-foreground">
            <Briefcase className="h-3.5 w-3.5 text-foreground-muted" />
            {formatEmploymentType(job.employment_type)}
          </span>
          {job.salary_range && (
            <span className="font-mono text-xs font-semibold text-foreground">
              {job.salary_range}
            </span>
          )}
          {deadline && (
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              Closes {deadline}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between text-xs font-semibold text-primary">
          <span>
            {hasExternal ? "Apply externally" : "View role details"}
          </span>
          {hasExternal ? (
            <ExternalLink className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          ) : (
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          )}
        </div>
      </div>
    </div>
  );

  const cardClassName =
    "group block h-full rounded-2xl border border-border bg-surface p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg";

  if (hasExternal && job.external_url) {
    return (
      <a
        href={job.external_url}
        target="_blank"
        rel="noopener noreferrer"
        className={cardClassName}
      >
        {cardBody}
      </a>
    );
  }

  return (
    <Link
      href={`/jobs/${encodeURIComponent(job.slug)}`}
      className={cardClassName}
    >
      {cardBody}
    </Link>
  );
}

export function JobsSection() {
  const [selectedCategory, setSelectedCategory] = useState("");
  const categoriesQuery = usePublicJobCategories();
  const jobsQuery = usePublicJobs({ category: selectedCategory });

  const categories = categoriesQuery.data ?? [];
  const jobs = jobsQuery.data ?? [];

  return (
    <section
      id="open-roles"
      aria-labelledby="jobs-heading"
      className="border-t border-border bg-background-alt/50 py-12 transition-colors sm:py-16"
    >
      <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
              Careers at SwiftPY
            </p>
            <h2
              id="jobs-heading"
              className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl"
            >
              Open Roles &amp; Opportunities
            </h2>
            <p className="max-w-2xl text-sm text-foreground-muted sm:text-base">
              Explore engineering, runtime, and ecosystem roles across teams
              building with SwiftPY.
            </p>
          </div>

          {categories.length > 0 && (
            <div
              role="group"
              aria-label="Filter open roles by category"
              className="flex flex-wrap gap-2"
            >
              <button
                type="button"
                onClick={() => setSelectedCategory("")}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  selectedCategory === ""
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-surface text-foreground-muted hover:border-foreground/30 hover:text-foreground"
                }`}
              >
                All roles
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.slug)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    selectedCategory === cat.slug
                      ? "border-primary bg-primary text-white"
                      : "border-border bg-surface text-foreground-muted hover:border-foreground/30 hover:text-foreground"
                  }`}
                >
                  {cat.name}
                  <span className="ml-1.5 opacity-75">{cat.jobs_count}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {jobsQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="h-64 animate-pulse rounded-2xl border border-border bg-surface p-6"
              />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-8 text-center">
            <Briefcase
              className="mx-auto h-7 w-7 text-foreground-muted/70"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm font-semibold text-foreground">
              {selectedCategory
                ? "No open roles in this category right now."
                : "No open roles right now."}
            </p>
            <p className="mt-1 text-xs text-foreground-muted">
              {selectedCategory
                ? "Try clearing the category filter to view all opportunities."
                : "Check back soon for new engineering and community opportunities."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
