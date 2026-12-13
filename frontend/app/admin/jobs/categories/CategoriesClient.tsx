"use client";

import { useMemo, useState, type FormEvent } from "react";
import { FolderTree, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { parseApiError } from "@/app/api/error";
import { useAutoSlug } from "@/app/admin/docs/hooks/useAutoSlug";
import { SearchableGroupedSelect } from "@/app/components/form/SearchableGroupedSelect";
import { PaginationBar } from "@/app/components/utils/PaginationBar";
import {
  buildJobCategorySelectOptions,
  getJobCategoryDescendantIds,
} from "@/lib/jobs/category-options";
import {
  DocsError,
  DocsFieldError,
  DocsModal,
  JobPageHeader,
  DocsPanel,
  DocsStatus,
  FormActions,
  inputClassName,
} from "../components/JobUi";
import { useJobCategories, usePaginatedJobCategories } from "../hooks/useJobs";
import type { JobCategory, JobCategoryPayload } from "../types/job.type";

export default function CategoriesClient() {
  const {
    categories: allCategories,
    error: allError,
    createCategory,
    updateCategory,
    deleteCategory,
  } = useJobCategories();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const {
    categories: visibleCategories,
    pagination,
    isLoading,
    isFetching,
    error: pagedError,
  } = usePaginatedJobCategories({ page, perPage: 20, search });
  const error = pagedError ?? allError;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<JobCategory | null>(null);
  const [parentId, setParentId] = useState("");
  const nameSlug = useAutoSlug();

  const categoriesById = useMemo(
    () => new Map(allCategories.map((category) => [category.id, category])),
    [allCategories],
  );

  const parentCategoryOptions = useMemo(() => {
    const excludeIds = new Set<number>();
    if (editing) {
      excludeIds.add(editing.id);
      for (const descendantId of getJobCategoryDescendantIds(
        allCategories,
        editing.id,
      )) {
        excludeIds.add(descendantId);
      }
    }
    return buildJobCategorySelectOptions(allCategories, {
      valueBy: "id",
      excludeIds,
    });
  }, [allCategories, editing]);

  const openForm = (category?: JobCategory) => {
    setEditing(category ?? null);
    setParentId(category?.parent_id ? String(category.parent_id) : "");
    nameSlug.reset(category?.name ?? "", category?.slug ?? "");
    createCategory.reset();
    updateCategory.reset();
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setParentId("");
    createCategory.reset();
    updateCategory.reset();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const payload: JobCategoryPayload = {
      parent_id: parentId ? Number(parentId) : null,
      name: nameSlug.source.trim(),
      slug: nameSlug.slug.trim(),
      description: String(values.get("description") ?? "").trim() || null,
      sort_order: Number(values.get("sort_order") ?? 0) || 0,
      is_active: values.get("is_active") === "on",
    };

    if (editing) {
      updateCategory.mutate(
        { id: editing.id, ...payload },
        { onSuccess: closeModal },
      );
    } else {
      createCategory.mutate(payload, { onSuccess: closeModal });
    }
  };

  const mutationError = createCategory.error ?? updateCategory.error;
  const fieldErrors = mutationError
    ? parseApiError(mutationError, "Unable to save the job category.").fieldErrors
    : {};

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <JobPageHeader
        title="Job categories"
        description="Organize open roles into departments or specialties."
        action={
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary/90 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add category
          </button>
        }
      />

      {error && (
        <DocsError error={error} fallback="Unable to load job categories." />
      )}
      {deleteCategory.error && (
        <DocsError
          error={deleteCategory.error}
          fallback="Unable to delete this job category."
        />
      )}

      <DocsPanel>
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-foreground">All categories</h2>
            <p className="mt-0.5 text-xs text-foreground-muted">
              {visibleCategories.length} shown · {pagination.total} total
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
              placeholder="Search categories..."
              className={`${inputClassName} pl-9`}
              aria-label="Search job categories"
            />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-background-alt text-xs uppercase tracking-wide text-foreground-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Category</th>
                <th className="px-5 py-3 font-semibold">Parent</th>
                <th className="px-5 py-3 font-semibold">Slug</th>
                <th className="px-5 py-3 text-right font-semibold">Jobs</th>
                <th className="px-5 py-3 text-right font-semibold">Order</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-12 text-center text-foreground-muted"
                  >
                    Loading categories...
                  </td>
                </tr>
              ) : visibleCategories.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-12 text-center text-foreground-muted"
                  >
                    {search ? "No matching job categories." : "No job categories yet."}
                  </td>
                </tr>
              ) : (
                visibleCategories.map((category) => {
                  const resolvedParent =
                    category.parent ??
                    (category.parent_id
                      ? categoriesById.get(category.parent_id)
                      : null);
                  return (
                    <tr
                      key={category.id}
                      className="transition hover:bg-background-alt/60"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 rounded-lg bg-primary/10 p-2 text-primary">
                            <FolderTree className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground">
                              {category.name}
                            </p>
                            {category.description && (
                              <p className="mt-0.5 max-w-md truncate text-xs text-foreground-muted">
                                {category.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-sm text-foreground-muted">
                        {resolvedParent ? (
                          <span className="inline-flex items-center rounded-md bg-background-alt px-2.5 py-0.5 text-xs font-medium text-foreground">
                            {resolvedParent.name}
                          </span>
                        ) : (
                          <span className="text-xs text-foreground-muted">
                            Top level
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 font-mono text-xs text-foreground-muted">
                      /{category.slug}
                    </td>
                    <td className="px-5 py-4 text-right tabular-nums text-foreground-muted">
                      {category.jobs_count ?? 0}
                    </td>
                    <td className="px-5 py-4 text-right tabular-nums text-foreground-muted">
                      {category.sort_order}
                    </td>
                    <td className="px-5 py-4">
                      <DocsStatus active={category.is_active} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openForm(category)}
                          aria-label={`Edit ${category.name}`}
                          className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Delete "${category.name}"? Subcategories and jobs in this category will also be deleted.`,
                              )
                            ) {
                              deleteCategory.mutate(category.id);
                            }
                          }}
                          aria-label={`Delete ${category.name}`}
                          disabled={deleteCategory.isPending}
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
          itemLabel="categories"
        />
      </DocsPanel>

      {modalOpen && (
        <DocsModal
          title={editing ? "Edit job category" : "Add job category"}
          onClose={closeModal}
        >
          {mutationError && (
            <div className="px-5 pt-4">
              <DocsError
                error={mutationError}
                fallback="Unable to save the job category."
                scrollIntoViewOnChange
              />
            </div>
          )}
          <form onSubmit={submit} className="space-y-4 p-5">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Name</span>
              <input
                required
                maxLength={255}
                value={nameSlug.source}
                onChange={(event) => nameSlug.handleSourceChange(event.target.value)}
                className={inputClassName}
                placeholder="Engineering"
              />
              <DocsFieldError message={fieldErrors.name} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Slug</span>
              <input
                required
                maxLength={255}
                value={nameSlug.slug}
                onChange={(event) => nameSlug.handleSlugChange(event.target.value)}
                className={inputClassName}
                placeholder="engineering"
              />
              <DocsFieldError message={fieldErrors.slug} />
            </label>
            <SearchableGroupedSelect
              id="job-category-parent-select"
              name="parent_id"
              label="Parent category (optional)"
              options={parentCategoryOptions}
              value={parentId}
              onChange={setParentId}
              clearable
              clearValue=""
              clearLabel="No parent (top-level category)"
              placeholder="No parent (top-level category)"
              searchPlaceholder="Search parent category..."
              emptyMessage="No matching job categories."
              triggerClassName={inputClassName}
              error={fieldErrors.parent_id}
            />
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Description (optional)</span>
              <textarea
                name="description"
                rows={3}
                defaultValue={editing?.description ?? ""}
                className={inputClassName}
              />
              <DocsFieldError message={fieldErrors.description} />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Sort order</span>
                <input
                  name="sort_order"
                  type="number"
                  min={0}
                  defaultValue={editing?.sort_order ?? 0}
                  className={inputClassName}
                />
                <DocsFieldError message={fieldErrors.sort_order} />
              </label>
              <label className="flex items-center gap-2 pt-7 text-sm font-medium">
                <input
                  type="checkbox"
                  name="is_active"
                  defaultChecked={editing?.is_active ?? true}
                  className="h-4 w-4 accent-primary"
                />
                Active
              </label>
            </div>
            <FormActions
              onCancel={closeModal}
              pending={createCategory.isPending || updateCategory.isPending}
            />
          </form>
        </DocsModal>
      )}
    </div>
  );
}
