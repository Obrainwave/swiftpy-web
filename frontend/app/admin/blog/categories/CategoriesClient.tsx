"use client";

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { ImagePlus, Pencil, Plus, Search, Trash2, X } from "lucide-react";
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
import { resolvePublicStorageUrl } from "@/lib/docs/group-icons";
import type { BlogCategory, BlogCategoryPayload } from "../types/blog.type";
import { useBlogCategories } from "../hooks/useBlog";

function getDescendantIds(categories: BlogCategory[], rootId: number): Set<number> {
  const descendants = new Set<number>([rootId]);
  const pending = [rootId];
  while (pending.length > 0) {
    const parentId = pending.pop();
    if (parentId === undefined) continue;
    for (const category of categories) {
      if (
        category.parent_id === parentId &&
        !descendants.has(category.id)
      ) {
        descendants.add(category.id);
        pending.push(category.id);
      }
    }
  }
  return descendants;
}

export default function CategoriesClient() {
  const {
    categories,
    isLoading,
    error,
    createCategory,
    updateCategory,
    deleteCategory,
  } = useBlogCategories();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BlogCategory | null>(null);
  const [description, setDescription] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const nameSlug = useAutoSlug();

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const filteredCategories = useMemo(() => {
    const term = search.trim().toLowerCase();
    return categories.filter((category) =>
      `${category.name} ${category.slug} ${category.description ?? ""}`
        .toLowerCase()
        .includes(term)
    );
  }, [categories, search]);

  const openForm = (category?: BlogCategory) => {
    setEditing(category ?? null);
    setDescription(category?.description ?? "");
    setImageFile(null);
    setPreviewUrl(null);
    nameSlug.reset(category?.name ?? "", category?.slug ?? "");
    createCategory.reset();
    updateCategory.reset();
    setModalOpen(true);
  };

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setImageFile(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const parentValue = String(values.get("parent_id") ?? "");
    const payload: BlogCategoryPayload = {
      name: nameSlug.source.trim(),
      slug: nameSlug.slug.trim(),
      description: description.trim() || null,
      parent_id: parentValue ? Number(parentValue) : null,
      sort_order: Number(values.get("sort_order") ?? 0),
      is_active: values.get("is_active") === "on",
      imageFile,
    };

    if (editing) {
      updateCategory.mutate(
        { id: editing.id, ...payload },
        { onSuccess: () => setModalOpen(false) }
      );
    } else {
      createCategory.mutate(payload, { onSuccess: () => setModalOpen(false) });
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    createCategory.reset();
    updateCategory.reset();
  };

  const mutationError = createCategory.error ?? updateCategory.error;
  const fieldErrors = mutationError
    ? parseApiError(mutationError, "Unable to save the category.").fieldErrors
    : {};
  const excludedParents = editing
    ? getDescendantIds(categories, editing.id)
    : new Set<number>();
  const parentOptions = categories.filter(
    (category) => !excludedParents.has(category.id)
  );
  const currentImage = previewUrl ?? resolvePublicStorageUrl(editing?.image);

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <BlogPageHeader
        title="Blog categories"
        description="Organize posts into clear, discoverable topics."
        action={
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Add category
          </button>
        }
      />

      {error && (
        <DocsError error={error} fallback="Unable to load blog categories." />
      )}
      {deleteCategory.error && (
        <DocsError
          error={deleteCategory.error}
          fallback="Unable to delete the category."
        />
      )}

      <DocsPanel>
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-foreground">All categories</h2>
            <p className="mt-0.5 text-xs text-foreground-muted">
              {filteredCategories.length} shown · {categories.length} total
            </p>
          </div>
          <label className="relative block w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search categories..."
              className={`${inputClassName} pl-9`}
              aria-label="Search blog categories"
            />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-background-alt text-xs uppercase tracking-wide text-foreground-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Category</th>
                <th className="px-5 py-3 font-semibold">Parent</th>
                <th className="px-5 py-3 font-semibold">Order</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-foreground-muted">
                    Loading categories...
                  </td>
                </tr>
              ) : filteredCategories.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-foreground-muted">
                    {search ? "No categories match your search." : "No categories yet."}
                  </td>
                </tr>
              ) : (
                filteredCategories.map((category) => {
                  const parent = categories.find(
                    (candidate) => candidate.id === category.parent_id
                  );
                  const imageUrl = resolvePublicStorageUrl(category.image);
                  return (
                    <tr key={category.id} className="transition hover:bg-background-alt/60">
                      <td className="px-5 py-4">
                        <div className="flex min-w-0 items-center gap-3">
                          {imageUrl ? (
                            <img
                              src={imageUrl}
                              alt=""
                              className="h-10 w-10 shrink-0 rounded-lg border border-border object-cover"
                            />
                          ) : (
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                              <ImagePlus className="h-4 w-4" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">
                              {category.name}
                            </p>
                            <p className="mt-1 truncate text-xs text-foreground-muted">
                              {category.slug}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-foreground-muted">
                        {parent?.name ?? "—"}
                      </td>
                      <td className="px-5 py-4 text-foreground-muted">
                        {category.sort_order}
                      </td>
                      <td className="px-5 py-4">
                        <BlogActiveStatus active={category.is_active} />
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openForm(category)}
                            aria-label={`Edit ${category.name}`}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Delete "${category.name}"? Its posts and child categories will also be deleted.`
                                )
                              ) {
                                deleteCategory.mutate(category.id);
                              }
                            }}
                            aria-label={`Delete ${category.name}`}
                            disabled={deleteCategory.isPending}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-red-500/10 hover:text-red-500 disabled:opacity-50"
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
      </DocsPanel>

      {modalOpen && (
        <DocsModal
          title={editing ? "Edit category" : "Add category"}
          onClose={closeModal}
        >
          {mutationError && (
            <div className="px-5 pt-4">
              <DocsError
                error={mutationError}
                fallback="Unable to save the category."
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
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Parent category</span>
              <select name="parent_id" defaultValue={editing?.parent_id ?? ""} className={inputClassName}>
                <option value="">None</option>
                {parentOptions.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
              <DocsFieldError message={fieldErrors.parent_id} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Description</span>
              <textarea
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className={inputClassName}
                placeholder="Briefly describe this category"
              />
              <DocsFieldError message={fieldErrors.description} />
            </label>
            <div className="space-y-2">
              <span className="block text-sm font-medium">Category image</span>
              <div className="flex flex-wrap items-center gap-4">
                {currentImage && (
                  <img
                    src={currentImage}
                    alt="Category preview"
                    className="h-20 w-28 rounded-lg border border-border object-cover"
                  />
                )}
                <div className="space-y-2">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    className="block w-full text-sm text-foreground-muted file:mr-3 file:rounded-lg file:border-0 file:bg-background-alt file:px-3 file:py-2 file:text-xs file:font-semibold file:text-foreground"
                  />
                  <p className="text-xs text-foreground-muted">
                    JPG, PNG, or WebP up to 2 MB.
                  </p>
                  {imageFile && (
                    <button
                      type="button"
                      onClick={() => {
                        setImageFile(null);
                        setPreviewUrl(null);
                      }}
                      className="inline-flex items-center gap-1 text-xs text-foreground-muted hover:text-foreground"
                    >
                      <X className="h-3 w-3" />
                      Remove selected file
                    </button>
                  )}
                </div>
              </div>
              <DocsFieldError message={fieldErrors.image} />
            </div>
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
              <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium">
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
