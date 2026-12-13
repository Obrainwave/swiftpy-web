"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { SearchableGroupedSelect } from "@/app/components/form/SearchableGroupedSelect";
import { PaginationBar } from "@/app/components/utils/PaginationBar";
import { buildJobCategorySelectOptions } from "@/lib/jobs/category-options";
import {
  formatEmploymentType,
  formatWorkMode,
  isSafeExternalUrl,
} from "@/lib/jobs/format";
import {
  DocsError,
  JobPageHeader,
  DocsPanel,
  inputClassName,
  JOB_STATUSES,
  JOB_WORK_MODES,
  JobStatusBadge,
} from "./components/JobUi";
import {
  useJobCategories,
  useJobMutations,
  usePaginatedJobs,
} from "./hooks/useJobs";

export default function JobsClient() {
  const { deleteJob } = useJobMutations();
  const {
    categories,
    isLoading: categoriesLoading,
    error: categoriesError,
  } = useJobCategories();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [workModeFilter, setWorkModeFilter] = useState("all");
  const [page, setPage] = useState(1);

  const {
    jobs: visibleJobs,
    pagination,
    isLoading,
    isFetching,
    error,
  } = usePaginatedJobs({
    page,
    perPage: 20,
    search,
    status: statusFilter,
    categoryId: categoryFilter,
    workMode: workModeFilter,
  });

  const canCreate = categories.length > 0 && !categoriesLoading;
  const groupedCategoryOptions = useMemo(
    () =>
      buildJobCategorySelectOptions(categories, {
        valueBy: "id",
        maxLevels: 3,
      }),
    [categories],
  );

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <JobPageHeader
        title="Jobs"
        description="Manage open roles displayed exclusively on the SwiftPY homepage."
        action={
          canCreate ? (
            <Link
              href="/admin/jobs/create"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" />
              Add job
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white opacity-50 shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Add job
            </button>
          )
        }
      />

      {categories.length === 0 &&
        !categoriesLoading &&
        !categoriesError &&
        !error && (
          <p className="rounded-xl border border-secondary/30 bg-secondary/5 px-4 py-3 text-sm text-foreground-muted">
            Add a job category before creating a job listing.
          </p>
        )}
      {error && <DocsError error={error} fallback="Unable to load jobs." />}
      {categoriesError && (
        <DocsError
          error={categoriesError}
          fallback="Unable to load job categories."
        />
      )}
      {deleteJob.error && (
        <DocsError error={deleteJob.error} fallback="Unable to delete this job." />
      )}

      <DocsPanel>
        <div className="space-y-3 border-b border-border p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-foreground">All job listings</h2>
              <p className="mt-0.5 text-xs text-foreground-muted">
                {visibleJobs.length} shown · {pagination.total} total
              </p>
            </div>
            <label className="relative block w-full sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search jobs..."
                className={`${inputClassName} pl-9`}
                aria-label="Search jobs"
              />
            </label>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <div>
              <SearchableGroupedSelect
                ariaLabel="Filter by category"
                options={groupedCategoryOptions}
                emptyOption={{
                  value: "all",
                  label: "All categories",
                }}
                value={categoryFilter}
                onChange={(nextValue) => {
                  setCategoryFilter(nextValue || "all");
                  setPage(1);
                }}
                placeholder="All categories"
                searchPlaceholder="Search category..."
                emptyMessage="No matching categories."
                triggerClassName={inputClassName}
              />
            </div>
            <label>
              <span className="sr-only">Filter by status</span>
              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
                className={inputClassName}
              >
                <option value="all">All statuses</option>
                {JOB_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status.charAt(0).toUpperCase() + status.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Filter by work mode</span>
              <select
                value={workModeFilter}
                onChange={(event) => {
                  setWorkModeFilter(event.target.value);
                  setPage(1);
                }}
                className={inputClassName}
              >
                <option value="all">All work modes</option>
                {JOB_WORK_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {formatWorkMode(mode)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-background-alt text-xs uppercase tracking-wide text-foreground-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Role</th>
                <th className="px-5 py-3 font-semibold">Category</th>
                <th className="px-5 py-3 font-semibold">Type &amp; Mode</th>
                <th className="px-5 py-3 font-semibold">Destination</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading || categoriesLoading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-foreground-muted"
                  >
                    Loading jobs...
                  </td>
                </tr>
              ) : visibleJobs.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-foreground-muted"
                  >
                    {search ||
                    statusFilter !== "all" ||
                    categoryFilter !== "all" ||
                    workModeFilter !== "all"
                      ? "No jobs match these filters."
                      : "No job listings yet."}
                  </td>
                </tr>
              ) : (
                visibleJobs.map((job) => {
                  const category = categories.find(
                    (cat) => cat.id === job.job_category_id,
                  );
                  const hasExternal = isSafeExternalUrl(job.external_url);
                  return (
                    <tr
                      key={job.id}
                      className="transition hover:bg-background-alt/60"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 rounded-lg bg-primary/10 p-2 text-primary">
                            <Briefcase className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-semibold text-foreground">
                                {job.title}
                              </p>
                              {job.is_featured && (
                                <Star
                                  className="h-3.5 w-3.5 fill-secondary text-secondary"
                                  aria-label="Featured"
                                />
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-foreground-muted">
                              {job.company_name} · {job.location}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-foreground-muted">
                        {category?.name ?? job.category?.name ?? "—"}
                      </td>
                      <td className="px-5 py-4 text-xs text-foreground-muted">
                        {formatEmploymentType(job.employment_type)} ·{" "}
                        {formatWorkMode(job.work_mode)}
                      </td>
                      <td className="px-5 py-4">
                        {hasExternal ? (
                          <a
                            href={job.external_url ?? "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-secondary/30 bg-secondary/10 px-2.5 py-0.5 text-xs font-medium text-secondary hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            External URL
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background-alt px-2.5 py-0.5 text-xs font-medium text-foreground-muted">
                            <FileText className="h-3 w-3" />
                            Details page
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <JobStatusBadge status={job.status} />
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          <Link
                            href={`/admin/jobs/${job.id}/edit`}
                            aria-label={`Edit ${job.title}`}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete "${job.title}"?`)) {
                                deleteJob.mutate(job.id);
                              }
                            }}
                            aria-label={`Delete ${job.title}`}
                            disabled={deleteJob.isPending}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-primary/10 hover:text-primary disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          currentPage={pagination.current_page}
          lastPage={pagination.last_page}
          total={pagination.total}
          from={pagination.from}
          to={pagination.to}
          onPageChange={setPage}
          disabled={isFetching}
          itemLabel="jobs"
        />
      </DocsPanel>
    </div>
  );
}
