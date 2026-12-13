"use client";

import { useState, type FormEvent } from "react";
import { Hash, Pencil, Plus, Search, Trash2 } from "lucide-react";
import {
  BlogActiveStatus,
  BlogPageHeader,
  DocsError,
  DocsFieldError,
  DocsModal,
  DocsPanel,
  FormActions,
  inputClassName,
} from "../components/BlogUi";
import { parseApiError } from "@/app/api/error";
import { useAutoSlug } from "@/app/admin/docs/hooks/useAutoSlug";
import { PaginationBar } from "@/app/components/utils/PaginationBar";
import type { BlogTag, BlogTagPayload } from "../types/blog.type";
import { useBlogTags, usePaginatedBlogTags } from "../hooks/useBlog";

export default function TagsClient() {
  const {
    error: allTagsError,
    createTag,
    updateTag,
    deleteTag,
  } = useBlogTags();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const {
    tags: visibleTags,
    pagination,
    isLoading,
    isFetching,
    error: pagedError,
  } = usePaginatedBlogTags({ page, perPage: 20, search });
  const error = pagedError ?? allTagsError;
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BlogTag | null>(null);
  const nameSlug = useAutoSlug();

  const openForm = (tag?: BlogTag) => {
    setEditing(tag ?? null);
    nameSlug.reset(tag?.name ?? "", tag?.slug ?? "");
    createTag.reset();
    updateTag.reset();
    setModalOpen(true);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const payload: BlogTagPayload = {
      name: nameSlug.source.trim(),
      slug: nameSlug.slug.trim(),
      is_active: values.get("is_active") === "on",
    };

    if (editing) {
      updateTag.mutate(
        { id: editing.id, ...payload },
        { onSuccess: () => setModalOpen(false) }
      );
    } else {
      createTag.mutate(payload, { onSuccess: () => setModalOpen(false) });
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    createTag.reset();
    updateTag.reset();
  };

  const mutationError = createTag.error ?? updateTag.error;
  const fieldErrors = mutationError
    ? parseApiError(mutationError, "Unable to save the tag.").fieldErrors
    : {};

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <BlogPageHeader
        title="Blog tags"
        description="Label posts with flexible topics and keywords."
        action={
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Add tag
          </button>
        }
      />

      {error && <DocsError error={error} fallback="Unable to load blog tags." />}
      {deleteTag.error && (
        <DocsError
          error={deleteTag.error}
          fallback="Unable to delete the tag."
        />
      )}

      <DocsPanel>
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-foreground">All tags</h2>
            <p className="mt-0.5 text-xs text-foreground-muted">
              {visibleTags.length} shown · {pagination.total} total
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
              placeholder="Search tags..."
              className={`${inputClassName} pl-9`}
              aria-label="Search blog tags"
            />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-background-alt text-xs uppercase tracking-wide text-foreground-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Tag</th>
                <th className="px-5 py-3 font-semibold">Slug</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-5 py-12 text-center text-foreground-muted">
                    Loading tags...
                  </td>
                </tr>
              ) : visibleTags.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-12 text-center text-foreground-muted">
                    {search ? "No tags match your search." : "No tags yet."}
                  </td>
                </tr>
              ) : (
                visibleTags.map((tag) => (
                  <tr key={tag.id} className="transition hover:bg-background-alt/60">
                    <td className="px-5 py-4">
                      <div className="flex min-w-0 items-center gap-3">

                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">
                            {tag.name}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="mt-1 truncate text-xs text-foreground-muted">
                        {tag.slug}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <BlogActiveStatus active={tag.is_active} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openForm(tag)}
                          aria-label={`Edit ${tag.name}`}
                          className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete "${tag.name}"?`)) {
                              deleteTag.mutate(tag.id);
                            }
                          }}
                          aria-label={`Delete ${tag.name}`}
                          disabled={deleteTag.isPending}
                          className="rounded-lg p-2 text-foreground-muted transition hover:bg-red-500/10 hover:text-red-500 disabled:opacity-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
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
          itemLabel="tags"
        />
      </DocsPanel>

      {modalOpen && (
        <DocsModal
          title={editing ? "Edit tag" : "Add tag"}
          onClose={closeModal}
        >
          {mutationError && (
            <div className="px-5 pt-4">
              <DocsError
                error={mutationError}
                fallback="Unable to save the tag."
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
                placeholder="python-guides"
              />
              <DocsFieldError message={fieldErrors.slug} />
            </label>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                name="is_active"
                defaultChecked={editing?.is_active ?? true}
                className="h-4 w-4 accent-primary"
              />
              Active
            </label>
            <FormActions
              onCancel={closeModal}
              pending={createTag.isPending || updateTag.isPending}
            />
          </form>
        </DocsModal>
      )}
    </div>
  );
}
