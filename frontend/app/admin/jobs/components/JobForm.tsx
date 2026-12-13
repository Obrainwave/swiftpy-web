"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import RichTextEditor from "@/app/components/editor/RichTextEditor";
import { useAutoSlug } from "@/app/admin/docs/hooks/useAutoSlug";
import { parseApiError } from "@/app/api/error";
import { SearchableGroupedSelect } from "@/app/components/form/SearchableGroupedSelect";
import { buildJobCategorySelectOptions } from "@/lib/jobs/category-options";
import { formatEmploymentType, formatWorkMode } from "@/lib/jobs/format";
import {
  DocsError,
  DocsFieldError,
  JobPageHeader,
  DocsPanel,
  FormActions,
  inputClassName,
  JOB_EMPLOYMENT_TYPES,
  JOB_STATUSES,
  JOB_WORK_MODES,
} from "./JobUi";
import { useJobCategories, useJobMutations } from "../hooks/useJobs";
import type {
  Job,
  JobEmploymentType,
  JobPayload,
  JobStatus,
  JobWorkMode,
} from "../types/job.type";

function toDateInputValue(value: string | null | undefined): string {
  if (!value) return "";
  return value.slice(0, 10);
}

export default function JobForm({
  mode,
  initialJob = null,
}: {
  mode: "create" | "edit";
  initialJob?: Job | null;
}) {
  const router = useRouter();
  const isEdit = mode === "edit";
  const {
    categories,
    isLoading: categoriesLoading,
    error: categoriesError,
  } = useJobCategories();
  const { createJob, updateJob } = useJobMutations();

  const titleSlug = useAutoSlug(initialJob?.title ?? "", initialJob?.slug ?? "");
  const [categoryId, setCategoryId] = useState(
    initialJob?.job_category_id ? String(initialJob.job_category_id) : "",
  );
  const [externalUrl, setExternalUrl] = useState(initialJob?.external_url ?? "");
  const [description, setDescription] = useState(initialJob?.description ?? "");
  const [descriptionError, setDescriptionError] = useState("");
  const [categoryError, setCategoryError] = useState("");

  const effectiveCategoryId =
    categoryId || (!isEdit && categories[0] ? String(categories[0].id) : "");

  const groupedCategoryOptions = useMemo(
    () =>
      buildJobCategorySelectOptions(categories, {
        valueBy: "id",
        maxLevels: 3,
      }),
    [categories],
  );

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const selectedCategoryId = Number(form.get("job_category_id") || effectiveCategoryId);
    if (!selectedCategoryId) {
      setCategoryError("Select a job category.");
      return;
    }

    const cleanedExternalUrl = externalUrl.trim() || null;
    const hasDescription =
      description.replace(/<[^>]+>/g, " ").trim().length > 0;
    if (!cleanedExternalUrl && !hasDescription) {
      setDescriptionError(
        "Provide a detailed job description when no external URL is set.",
      );
      return;
    }

    setCategoryError("");
    setDescriptionError("");

    const payload: JobPayload = {
      job_category_id: selectedCategoryId,
      title: titleSlug.source.trim(),
      slug: titleSlug.slug.trim(),
      company_name: String(form.get("company_name") ?? "").trim() || "SwiftPY",
      location: String(form.get("location") ?? "").trim(),
      work_mode: String(form.get("work_mode") ?? "remote") as JobWorkMode,
      employment_type: String(
        form.get("employment_type") ?? "full_time",
      ) as JobEmploymentType,
      experience_level:
        String(form.get("experience_level") ?? "").trim() || null,
      salary_range: String(form.get("salary_range") ?? "").trim() || null,
      summary: String(form.get("summary") ?? "").trim(),
      description: hasDescription ? description : null,
      external_url: cleanedExternalUrl,
      application_email:
        String(form.get("application_email") ?? "").trim() || null,
      is_featured: form.get("is_featured") === "on",
      sort_order: Number(form.get("sort_order") ?? 0) || 0,
      status: String(form.get("status") ?? "published") as JobStatus,
      application_deadline:
        String(form.get("application_deadline") ?? "").trim() || null,
    };

    if (isEdit && initialJob) {
      updateJob.mutate(
        { id: initialJob.id, ...payload },
        { onSuccess: () => router.push("/admin/jobs") },
      );
    } else {
      createJob.mutate(payload, {
        onSuccess: () => router.push("/admin/jobs"),
      });
    }
  };

  const mutationError = createJob.error ?? updateJob.error;
  const fieldErrors = mutationError
    ? parseApiError(mutationError, "Unable to save this job listing.").fieldErrors
    : {};

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <Link
          href="/admin/jobs"
          className="inline-flex items-center gap-2 text-sm font-semibold text-foreground-muted transition hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          All jobs
        </Link>
      </div>

      <JobPageHeader
        title={isEdit ? "Edit job listing" : "Create job listing"}
        description={
          isEdit
            ? "Update role details, application routing, and publication settings."
            : "Publish a new career opportunity to the SwiftPY homepage."
        }
      />

      {categoriesError && (
        <DocsError
          error={categoriesError}
          fallback="Unable to load job categories."
        />
      )}
      {categories.length === 0 && !categoriesLoading && !categoriesError && (
        <p className="rounded-xl border border-secondary/30 bg-secondary/5 px-4 py-3 text-sm text-foreground-muted">
          Create a job category before posting a job.
        </p>
      )}
      {mutationError && (
        <DocsError
          error={mutationError}
          fallback="Unable to save this job listing."
          scrollIntoViewOnChange
        />
      )}

      <DocsPanel>
        <form onSubmit={submit} className="space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Job title</span>
              <input
                required
                maxLength={255}
                value={titleSlug.source}
                onChange={(event) =>
                  titleSlug.handleSourceChange(event.target.value)
                }
                className={inputClassName}
                placeholder="Senior Python Runtime Engineer"
              />
              <DocsFieldError message={fieldErrors.title} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Slug</span>
              <input
                required
                maxLength={255}
                value={titleSlug.slug}
                onChange={(event) =>
                  titleSlug.handleSlugChange(event.target.value)
                }
                className={inputClassName}
                placeholder="senior-python-runtime-engineer"
              />
              <DocsFieldError message={fieldErrors.slug} />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <SearchableGroupedSelect
              id="job-category-select"
              name="job_category_id"
              label="Category"
              required
              options={groupedCategoryOptions}
              value={effectiveCategoryId}
              onChange={(nextValue) => {
                setCategoryId(nextValue);
                if (nextValue) setCategoryError("");
              }}
              placeholder={
                categories.length > 0
                  ? "Select category..."
                  : "No categories available"
              }
              searchPlaceholder="Search category..."
              emptyMessage="No matching job categories."
              triggerClassName={inputClassName}
              error={categoryError || fieldErrors.job_category_id}
              disabled={categoriesLoading || categories.length === 0}
            />

            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Company name</span>
              <input
                name="company_name"
                maxLength={255}
                defaultValue={initialJob?.company_name ?? "SwiftPY"}
                className={inputClassName}
              />
              <DocsFieldError message={fieldErrors.company_name} />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Location</span>
              <input
                name="location"
                required
                maxLength={255}
                defaultValue={initialJob?.location ?? ""}
                className={inputClassName}
                placeholder="Remote / Worldwide"
              />
              <DocsFieldError message={fieldErrors.location} />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Work mode</span>
              <select
                name="work_mode"
                defaultValue={initialJob?.work_mode ?? "remote"}
                className={inputClassName}
              >
                {JOB_WORK_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {formatWorkMode(mode)}
                  </option>
                ))}
              </select>
              <DocsFieldError message={fieldErrors.work_mode} />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Employment type</span>
              <select
                name="employment_type"
                defaultValue={initialJob?.employment_type ?? "full_time"}
                className={inputClassName}
              >
                {JOB_EMPLOYMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {formatEmploymentType(type)}
                  </option>
                ))}
              </select>
              <DocsFieldError message={fieldErrors.employment_type} />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Experience level</span>
              <input
                name="experience_level"
                maxLength={100}
                defaultValue={initialJob?.experience_level ?? ""}
                className={inputClassName}
                placeholder="Senior / Mid-level"
              />
              <DocsFieldError message={fieldErrors.experience_level} />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Salary range</span>
              <input
                name="salary_range"
                maxLength={120}
                defaultValue={initialJob?.salary_range ?? ""}
                className={inputClassName}
                placeholder="$140k - $180k"
              />
              <DocsFieldError message={fieldErrors.salary_range} />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Status</span>
              <select
                name="status"
                defaultValue={initialJob?.status ?? "published"}
                className={inputClassName}
              >
                {JOB_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status.charAt(0).toUpperCase() + status.slice(1)}
                  </option>
                ))}
              </select>
              <DocsFieldError message={fieldErrors.status} />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Application deadline</span>
              <input
                name="application_deadline"
                type="date"
                defaultValue={toDateInputValue(initialJob?.application_deadline)}
                className={inputClassName}
              />
              <DocsFieldError message={fieldErrors.application_deadline} />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Sort order</span>
              <input
                name="sort_order"
                type="number"
                min={0}
                defaultValue={initialJob?.sort_order ?? 0}
                className={inputClassName}
              />
              <DocsFieldError message={fieldErrors.sort_order} />
            </label>

            <label className="flex items-center gap-2 pt-7 text-sm font-medium">
              <input
                type="checkbox"
                name="is_featured"
                defaultChecked={initialJob?.is_featured ?? false}
                className="h-4 w-4 accent-primary"
              />
              Featured on homepage
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Summary</span>
            <textarea
              name="summary"
              required
              maxLength={500}
              rows={2}
              defaultValue={initialJob?.summary ?? ""}
              className={inputClassName}
              placeholder="Concise pitch displayed on homepage role cards..."
            />
            <DocsFieldError message={fieldErrors.summary} />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">
                External application URL (optional)
              </span>
              <input
                name="external_url"
                type="url"
                maxLength={500}
                value={externalUrl}
                onChange={(event) => {
                  setExternalUrl(event.target.value);
                  if (event.target.value.trim()) setDescriptionError("");
                }}
                className={inputClassName}
                placeholder="https://boards.greenhouse.io/swiftpy/jobs/123"
              />
              <p className="text-xs text-foreground-muted">
                When set, clicking this job on the homepage opens this URL directly
                instead of an internal job details page.
              </p>
              <DocsFieldError message={fieldErrors.external_url} />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium">
                Application email (optional)
              </span>
              <input
                name="application_email"
                type="email"
                maxLength={255}
                defaultValue={initialJob?.application_email ?? ""}
                className={inputClassName}
                placeholder="careers@swiftpy.dev"
              />
              <p className="text-xs text-foreground-muted">
                Used on the internal job details page when applying by email.
              </p>
              <DocsFieldError message={fieldErrors.application_email} />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-medium">
              Full description{" "}
              {externalUrl.trim() ? "(optional when external URL is set)" : "*"}
            </span>
            <RichTextEditor
              key={`job-desc-${initialJob?.id ?? "new"}`}
              value={description}
              onChange={(next) => {
                setDescription(next);
                if (next.trim()) setDescriptionError("");
              }}
              placeholder="Describe responsibilities, requirements, benefits, and how to apply..."
            />
            <DocsFieldError
              message={
                (fieldErrors.description ?? descriptionError) || undefined
              }
            />
          </div>

          <FormActions
            onCancel={() => router.push("/admin/jobs")}
            pending={createJob.isPending || updateJob.isPending}
            submitLabel={isEdit ? "Update job" : "Create job"}
          />
        </form>
      </DocsPanel>
    </div>
  );
}
