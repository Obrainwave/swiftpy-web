"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { ImagePlus, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import {
  DocsError,
  DocsFieldError,
  DocsModal,
  DocsPageHeader,
  DocsPanel,
  DocsStatus,
  FormActions,
  inputClassName,
} from "../components/DocsUi";
import { parseApiError } from "@/app/api/error";
import {
  useAutoSlug,
  useGroups,
  usePaginatedGroups,
  useVersions,
} from "../hooks";
import type { DocGroup, DocGroupPayload } from "../types/docs.type";
import GradientButton from "@/app/components/utils/GradientButton";
import RichTextEditor from "@/app/components/editor/RichTextEditor";
import { ImageDimensionsFields } from "@/app/components/form/ImageDimensionsFields";
import { PaginationBar } from "@/app/components/utils/PaginationBar";
import { validateImageDimensions } from "@/lib/form/image-dimensions";
import {
  DOC_GROUP_ICON_OPTIONS,
  getDocGroupIcon,
  resolveDocGroupImageUrl,
} from "@/lib/docs/group-icons";

export default function DocGroupsPage() {
  const {
    groups,
    error: allGroupsError,
    search,
    versionId,
    setSearch,
    setVersionId,
    createGroup,
    updateGroup,
    deleteGroup,
  } = useGroups();
  const [page, setPage] = useState(1);
  const {
    groups: visibleGroups,
    pagination,
    isLoading,
    isFetching,
    error: pagedError,
  } = usePaginatedGroups({
    page,
    perPage: 20,
    search,
    versionId,
  });
  const error = pagedError ?? allGroupsError;
  const {
    versions,
    isLoading: versionsLoading,
    error: versionsError,
  } = useVersions();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DocGroup | null>(null);
  const [formVersionId, setFormVersionId] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formIcon, setFormIcon] = useState<string>("");
  const [formImageFile, setFormImageFile] = useState<File | null>(null);
  const [objectPreviewUrl, setObjectPreviewUrl] = useState<string | null>(null);
  const [imageWidth, setImageWidth] = useState("");
  const [imageHeight, setImageHeight] = useState("");
  const [widthError, setWidthError] = useState("");
  const [heightError, setHeightError] = useState("");
  const nameSlug = useAutoSlug();

  useEffect(() => {
    return () => {
      if (objectPreviewUrl) {
        URL.revokeObjectURL(objectPreviewUrl);
      }
    };
  }, [objectPreviewUrl]);

  const openForm = (group?: DocGroup) => {
    setEditing(group ?? null);
    setFormDescription(group?.description ?? "");
    setFormIcon(group?.icon ?? "");
    setFormImageFile(null);
    setObjectPreviewUrl(null);
    setImageWidth("");
    setImageHeight("");
    setWidthError("");
    setHeightError("");
    nameSlug.reset(group?.name ?? "", group?.slug ?? "");
    setFormVersionId(
      String(
        group?.doc_version_id ??
        (versionId === "all" ? versions[0]?.id ?? "" : versionId)
      )
    );
    createGroup.reset();
    updateGroup.reset();
    setModalOpen(true);
  };

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setFormImageFile(file);
    setObjectPreviewUrl(file ? URL.createObjectURL(file) : null);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const dimensions = validateImageDimensions(imageWidth, imageHeight);
    if (dimensions.hasError) {
      setWidthError(dimensions.widthError ?? "");
      setHeightError(dimensions.heightError ?? "");
      return;
    }
    setWidthError("");
    setHeightError("");

    const form = new FormData(event.currentTarget);
    const parentValue = String(form.get("parent_id") ?? "");
    const payload: DocGroupPayload = {
      name: String(form.get("name") ?? "").trim(),
      subtitle: String(form.get("subtitle") ?? "").trim(),
      slug: String(form.get("slug") ?? "").trim() || null,
      doc_version_id: Number(form.get("doc_version_id")),
      parent_id: parentValue ? Number(parentValue) : null,
      description: formDescription.trim() || null,
      sort_order: Number(form.get("sort_order") ?? 0),
      icon: formIcon.trim() || null,
      example_link: String(form.get("example_link") ?? "").trim() || null,
      is_active: form.get("is_active") === "on",
      imageFile: formImageFile,
      width: dimensions.width,
      height: dimensions.height,
    };

    if (editing) {
      updateGroup.mutate(
        { id: editing.id, ...payload },
        { onSuccess: () => setModalOpen(false) }
      );
    } else {
      createGroup.mutate(payload, { onSuccess: () => setModalOpen(false) });
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    createGroup.reset();
    updateGroup.reset();
  };

  const mutationError = createGroup.error ?? updateGroup.error;
  const parsedMutationError = mutationError
    ? parseApiError(mutationError, "Unable to save the group.")
    : null;
  const fieldErrors = parsedMutationError?.fieldErrors ?? {};
  const parentGroups = groups.filter(
    (group) =>
      group.id !== editing?.id &&
      group.doc_version_id === Number(formVersionId)
  );
  const activePreviewUrl =
    objectPreviewUrl ?? resolveDocGroupImageUrl(editing?.image);

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <DocsPageHeader
        title="Documentation groups"
        description="Organize documentation into versioned sections and topics."
        action={
          <GradientButton
            size="sm"
            rounded="sm"
            onClick={() => openForm()}
            className="flex-row items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            <div className="flex items-center justify-center gap-1">
              <Plus className="h-4 w-4" />
              <span>Add Group</span>
            </div>
          </GradientButton>
        }
      />

      {versions.length === 0 &&
        !isLoading &&
        !versionsLoading &&
        !error &&
        !versionsError && (
          <p className="rounded-xl border border-secondary/30 bg-secondary/5 px-4 py-3 text-sm text-foreground-muted">
            Create a documentation version before adding a group.
          </p>
        )}
      {error && (
        <DocsError
          error={error}
          fallback="Unable to load documentation groups."
        />
      )}
      {versionsError && (
        <DocsError
          error={versionsError}
          fallback="Unable to load documentation versions."
        />
      )}
      {deleteGroup.error && (
        <DocsError
          error={deleteGroup.error}
          fallback="Unable to delete the group."
        />
      )}

      <DocsPanel>
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-foreground">All groups</h2>
            <p className="mt-0.5 text-xs text-foreground-muted">
              {visibleGroups.length} shown · {pagination.total} total
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label>
              <span className="sr-only">Filter by version</span>
              <select
                value={versionId}
                onChange={(event) => {
                  setVersionId(event.target.value);
                  setPage(1);
                }}
                className={`${inputClassName} sm:w-44`}
              >
                <option value="all">All versions</option>
                {versions.map((version) => (
                  <option key={version.id} value={version.id}>
                    {version.version}
                  </option>
                ))}
              </select>
            </label>
            <label className="relative block sm:w-60">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search groups..."
                className={`${inputClassName} pl-9`}
                aria-label="Search groups"
              />
            </label>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-background-alt text-xs uppercase tracking-wide text-foreground-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Group</th>
                <th className="px-5 py-3 font-semibold">Version</th>
                <th className="px-5 py-3 font-semibold">Parent</th>
                <th className="px-5 py-3 font-semibold text-center">Sort Order</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading || versionsLoading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-foreground-muted">
                    Loading groups...
                  </td>
                </tr>
              ) : visibleGroups.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-foreground-muted">
                    {search || versionId !== "all"
                      ? "No groups match these filters."
                      : "No groups yet."}
                  </td>
                </tr>
              ) : (
                visibleGroups.map((group) => {
                  const GroupIcon = getDocGroupIcon(group.icon);
                  return (
                    <tr key={group.id} className="transition hover:bg-background-alt/60">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <GroupIcon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground">{group.name}</p>
                            <p className="mt-0.5 text-xs text-foreground-muted">
                              {group.subtitle || "No subtitle"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-foreground-muted">
                        {versions.find((version) => version.id === group.doc_version_id)
                          ?.version ?? "—"}
                      </td>
                      <td className="px-5 py-4 text-foreground-muted">
                        {groups.find((candidate) => candidate.id === group.parent_id)
                          ?.name ?? "—"}
                      </td>
                      <td className="px-5 py-4 text-center text-foreground-muted">
                        {group.sort_order}
                      </td>
                      <td className="px-5 py-4">
                        <DocsStatus active={group.is_active} />
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openForm(group)}
                            aria-label={`Edit ${group.name}`}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete "${group.name}"?`)) {
                                deleteGroup.mutate(group.id, {
                                  onSuccess: () => {
                                    if (visibleGroups.length === 1 && page > 1) {
                                      setPage((current) => Math.max(1, current - 1));
                                    }
                                  },
                                });
                              }
                            }}
                            aria-label={`Delete ${group.name}`}
                            disabled={deleteGroup.isPending}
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
        <PaginationBar
          currentPage={pagination.current_page}
          lastPage={pagination.last_page}
          total={pagination.total}
          from={pagination.from}
          to={pagination.to}
          onPageChange={setPage}
          disabled={isFetching}
          itemLabel="groups"
        />
      </DocsPanel>

      {modalOpen && (
        <DocsModal
          title={editing ? "Edit group" : "Add group"}
          onClose={closeModal}
          wide={false}
        >
          {mutationError && (
            <div className="px-5 pt-4">
              <DocsError
                error={mutationError}
                fallback="Unable to save the group."
                scrollIntoViewOnChange
              />
            </div>
          )}
          <form onSubmit={submit} className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Group name</span>
                <input
                  name="name"
                  required
                  value={nameSlug.source}
                  onChange={(event) => nameSlug.handleSourceChange(event.target.value)}
                  className={inputClassName}
                />
                <DocsFieldError message={fieldErrors.name} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Slug</span>
                <input
                  name="slug"
                  value={nameSlug.slug}
                  onChange={(event) => nameSlug.handleSlugChange(event.target.value)}
                  className={inputClassName}
                  placeholder="getting-started"
                />
                <DocsFieldError message={fieldErrors.slug} />
              </label>
            </div>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Subtitle</span>
              <input
                name="subtitle"
                required
                maxLength={200}
                defaultValue={editing?.subtitle ?? ""}
                className={inputClassName}
              />
              <DocsFieldError message={fieldErrors.subtitle} />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Version</span>
                <select
                  name="doc_version_id"
                  required
                  value={formVersionId}
                  onChange={(event) => setFormVersionId(event.target.value)}
                  className={inputClassName}
                >
                  {versions.map((version) => (
                    <option key={version.id} value={version.id}>
                      {version.version}
                    </option>
                  ))}
                </select>
                <DocsFieldError message={fieldErrors.doc_version_id} />
              </label>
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
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Example link</span>
                <input
                  name="example_link"
                  type="url"
                  defaultValue={editing?.example_link ?? ""}
                  className={inputClassName}
                />
                <DocsFieldError message={fieldErrors.example_link} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Parent group</span>
                <select
                  name="parent_id"
                  defaultValue={editing?.parent_id ?? ""}
                  className={inputClassName}
                >
                  <option value="">None</option>
                  {parentGroups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
                <DocsFieldError message={fieldErrors.parent_id} />
              </label>
            </div>
            {/* Sidebar Icon Picker */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Sidebar icon</span>
                {formIcon && (
                  <button
                    type="button"
                    onClick={() => setFormIcon("")}
                    className="text-xs font-medium text-foreground-muted hover:text-primary cursor-pointer"
                  >
                    Clear ({formIcon})
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6">
                {DOC_GROUP_ICON_OPTIONS.map((option) => {
                  const IconComponent = option.icon;
                  const selected = formIcon === option.key;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => setFormIcon(option.key)}
                      title={option.label}
                      aria-label={`Select ${option.label} icon`}
                      aria-pressed={selected}
                      className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2.5 text-[10px] transition cursor-pointer ${selected
                        ? "border-primary bg-primary/10 font-semibold text-primary shadow-2xs"
                        : "border-border bg-background text-foreground-muted hover:border-foreground/30 hover:text-foreground"
                        }`}
                    >
                      <IconComponent className="h-4 w-4 shrink-0" />
                      <span className="w-full truncate text-center">
                        {option.key}
                      </span>
                    </button>
                  );
                })}
              </div>
              <DocsFieldError message={fieldErrors.icon} />
            </div>

            {/* Hero Image Upload */}
            <div className="space-y-2">
              <span className="block text-sm font-medium">Hero image</span>
              <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-3 sm:flex-row sm:items-center">
                {activePreviewUrl ? (
                  <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-lg border border-border bg-surface">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activePreviewUrl}
                      alt="Group hero preview"
                      className="h-full w-full object-contain p-1"
                    />
                  </div>
                ) : (
                  <div className="flex h-20 w-32 shrink-0 items-center justify-center rounded-lg border border-dashed border-border bg-background-alt text-foreground-muted">
                    <ImagePlus className="h-5 w-5" />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleImageChange}
                      className="block w-full max-w-xs text-xs text-foreground-muted file:mr-3 file:rounded-lg file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-foreground hover:file:bg-background-alt cursor-pointer"
                    />
                    {formImageFile && (
                      <button
                        type="button"
                        onClick={() => {
                          setFormImageFile(null);
                          setObjectPreviewUrl(null);
                        }}
                        aria-label="Clear selected image"
                        className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs text-foreground-muted hover:text-foreground cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                        <span>Cancel file</span>
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-foreground-muted">
                    Displayed on the right side of the documentation hero banner (PNG, JPG, WebP, or GIF, max 2MB · Converted to WebP).
                  </p>
                </div>
              </div>
              <DocsFieldError message={fieldErrors.image} />
              <ImageDimensionsFields
                width={imageWidth}
                height={imageHeight}
                onWidthChange={(val) => {
                  setImageWidth(val);
                  if (widthError) setWidthError("");
                }}
                onHeightChange={(val) => {
                  setImageHeight(val);
                  if (heightError) setHeightError("");
                }}
                widthError={widthError || fieldErrors.width || fieldErrors.image_width}
                heightError={heightError || fieldErrors.height || fieldErrors.image_height}
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-sm font-medium">Description</span>
              <textarea
                name="description"
                rows={3}
                defaultValue={editing?.description ?? ""}
                className={inputClassName}
              />
              <DocsFieldError message={fieldErrors.description} />
            </div>

            <div className="space-y-1">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  name="is_active"
                  defaultChecked={editing?.is_active ?? true}
                  className="h-4 w-4 accent-primary"
                />
                Active
              </label>
              <DocsFieldError message={fieldErrors.is_active} />
            </div>
            <FormActions
              onCancel={closeModal}
              pending={createGroup.isPending || updateGroup.isPending}
            />
          </form>
        </DocsModal>
      )}
    </div>
  );
}
