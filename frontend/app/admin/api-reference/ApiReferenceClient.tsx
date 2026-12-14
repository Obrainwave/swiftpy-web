"use client";

import { useMemo, useState, type FormEvent } from "react";
import { BookOpen, Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import {
  DocsError,
  DocsFieldError,
  DocsModal,
  DocsPageHeader,
  DocsPanel,
  FormActions,
  inputClassName,
} from "@/app/admin/docs/components/DocsUi";
import { parseApiError } from "@/app/api/error";
import { useAutoSlug, useApiReferences, useContents, useVersions } from "@/app/admin/docs/hooks";
import type {
  ApiReference,
  ApiReferencePayload,
} from "@/app/admin/docs/types/docs.type";
import {
  DocsControlledCodeInputField,
  DocsMarkdownField,
  DocsRichContentField,
} from "@/app/admin/docs/components/DocsContentPreview";
import { GradientButton } from "@/app/components/utils";
import { PublishedCodeBlock } from "@/app/components/editor/PublishedCodeBlock";
import { PublishedRichContent } from "@/app/components/editor/PublishedRichContent";
import RichTextEditor from "@/app/components/editor/RichTextEditor";

export default function ApiReferenceClient() {
  const {
    references,
    isLoading,
    error,
    createReference,
    updateReference,
    deleteReference,
  } = useApiReferences();
  const {
    contents,
    isLoading: contentsLoading,
    error: contentsError,
  } = useContents();
  const {
    versions,
    isLoading: versionsLoading,
    error: versionsError,
  } = useVersions();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ApiReference | null>(null);
  const [previewing, setPreviewing] = useState<ApiReference | null>(null);
  const [sinceVersion, setSinceVersion] = useState("");
  const [quickExample, setQuickExample] = useState("");
  const nameSlug = useAutoSlug();
  const activeVersions = versions.filter((version) => version.is_active);

  const filteredReferences = useMemo(() => {
    const term = search.trim().toLowerCase();
    return references.filter((reference) =>
      [
        reference.name,
        reference.slug,
        reference.class_name,
        reference.namespace ?? "",
        reference.import_file,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [references, search]);

  const openForm = (reference?: ApiReference) => {
    setEditing(reference ?? null);
    setSinceVersion(reference?.since_version ?? "");
    setQuickExample(reference?.quick_example ?? "");
    nameSlug.reset(reference?.name ?? "", reference?.slug ?? "");
    createReference.reset();
    updateReference.reset();
    setModalOpen(true);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const docValue = String(values.get("doc_id") ?? "");
    const payload: ApiReferencePayload = {
      doc_id: docValue ? Number(docValue) : null,
      name: nameSlug.source.trim(),
      slug: nameSlug.slug.trim(),
      description: String(values.get("description") ?? "").trim() || null,
      class_name: String(values.get("class_name") ?? "").trim(),
      namespace: String(values.get("namespace") ?? "").trim() || null,
      import_file: String(values.get("import_file") ?? "").trim(),
      is_active: values.get("is_active") === "on",
      since_version: sinceVersion || null,
      quick_example: quickExample.trim() || null,
      constructor_signature: String(values.get("constructor_signature") ?? "").trim() || null,
      constructor_description: String(values.get("constructor_description") ?? "").trim() || null,
      properties: String(values.get("properties") ?? "").trim() || null,
      methods: String(values.get("methods") ?? "").trim() || null,
      validation: String(values.get("validation") ?? "").trim() || null,
      examples: String(values.get("examples") ?? "").trim() || null,
    };

    if (editing) {
      updateReference.mutate(
        { id: editing.id, ...payload },
        { onSuccess: () => setModalOpen(false) }
      );
    } else {
      createReference.mutate(payload, { onSuccess: () => setModalOpen(false) });
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    createReference.reset();
    updateReference.reset();
  };

  const mutationError = createReference.error ?? updateReference.error;
  const fieldErrors = mutationError
    ? parseApiError(mutationError, "Unable to save the API reference.").fieldErrors
    : {};

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <DocsPageHeader
        title="API references"
        description="Manage the API reference entries shown in your documentation."
        action={
          <GradientButton
            type="button"
            size="sm"
            rounded="sm"
            onClick={() => openForm()}
            className="flex-row items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm"
          >
            <div className="flex items-center justify-center gap-1">
              <Plus className="h-4 w-4" />
              Add API reference
            </div>
          </GradientButton>
        }
      />

      {error && (
        <DocsError error={error} fallback="Unable to load API references." />
      )}
      {contentsError && (
        <DocsError error={contentsError} fallback="Unable to load documentation pages." />
      )}
      {deleteReference.error && (
        <DocsError
          error={deleteReference.error}
          fallback="Unable to delete the API reference."
        />
      )}

      <DocsPanel>
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-foreground">All API references</h2>
            <p className="mt-0.5 text-xs text-foreground-muted">
              {filteredReferences.length} shown · {references.length} total
            </p>
          </div>
          <label className="relative block w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search API references..."
              className={`${inputClassName} pl-9`}
              aria-label="Search API references"
            />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-background-alt text-xs uppercase tracking-wide text-foreground-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Reference</th>
                <th className="px-5 py-3 font-semibold">Class</th>
                <th className="px-5 py-3 font-semibold">Documentation page</th>
                <th className="px-5 py-3 font-semibold">Import file</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading || contentsLoading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-foreground-muted">
                    Loading API references...
                  </td>
                </tr>
              ) : filteredReferences.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-foreground-muted">
                    {search ? "No API references match your search." : "No API references yet."}
                  </td>
                </tr>
              ) : (
                filteredReferences.map((reference) => {
                  const doc = contents.find((content) => content.id === reference.doc_id);
                  return (
                    <tr key={reference.id} className="transition hover:bg-background-alt/60">
                      <td className="px-5 py-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <BookOpen className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">
                              {reference.name}
                            </p>
                            <p className="mt-1 truncate text-xs text-foreground-muted">
                              {reference.slug} · {reference.is_active ? "Published" : "Draft"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <p className="truncate font-medium text-foreground">
                          {reference.class_name}
                        </p>
                        {reference.namespace && (
                          <p className="mt-1 truncate text-xs text-foreground-muted">
                            {reference.namespace}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-foreground-muted">
                        {doc?.title ?? reference.doc?.title ?? "—"}
                      </td>
                      <td className="px-5 py-4 text-foreground-muted">
                        <span className="block max-w-[220px] truncate" title={reference.import_file}>
                          {reference.import_file}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewing(reference)}
                            aria-label={`Preview ${reference.name}`}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openForm(reference)}
                            aria-label={`Edit ${reference.name}`}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete "${reference.name}"?`)) {
                                deleteReference.mutate(reference.id);
                              }
                            }}
                            aria-label={`Delete ${reference.name}`}
                            disabled={deleteReference.isPending}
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
          title={editing ? "Edit API reference" : "Add API reference"}
          onClose={closeModal}
        >
          {mutationError && (
            <div className="px-5 pt-4">
              <DocsError
                error={mutationError}
                fallback="Unable to save the API reference."
                scrollIntoViewOnChange
              />
            </div>
          )}
          <form onSubmit={submit} className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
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
                  placeholder="http-router"
                />
                <DocsFieldError message={fieldErrors.slug} />
              </label>
            </div>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Documentation page</span>
              <select
                name="doc_id"
                defaultValue={editing?.doc_id ?? ""}
                className={inputClassName}
              >
                <option value="">No associated page</option>
                {contents.map((content) => (
                  <option key={content.id} value={content.id}>
                    {content.title}
                  </option>
                ))}
              </select>
              <DocsFieldError message={fieldErrors.doc_id} />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Class</span>
                <input
                  name="class_name"
                  required
                  maxLength={255}
                  defaultValue={editing?.class_name ?? ""}
                  className={inputClassName}
                  placeholder="swiftpy.http.router.Router"
                />
                <DocsFieldError message={fieldErrors.class_name} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Namespace</span>
                <input
                  name="namespace"
                  maxLength={255}
                  defaultValue={editing?.namespace ?? ""}
                  className={inputClassName}
                  placeholder="swiftpy.http.router"
                />
                <DocsFieldError message={fieldErrors.namespace} />
              </label>
            </div>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Import file</span>
              <input
                name="import_file"
                required
                maxLength={255}
                defaultValue={editing?.import_file ?? ""}
                className={inputClassName}
                placeholder="swiftpy.http.router"
              />
              <DocsFieldError message={fieldErrors.import_file} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Description</span>
              <textarea
                name="description"
                rows={3}
                defaultValue={editing?.description ?? ""}
                className={inputClassName}
                placeholder="Describe what this API reference covers."
              />
              <DocsFieldError message={fieldErrors.description} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Since version</span>
              <select
                name="since_version"
                value={sinceVersion}
                onChange={(event) => setSinceVersion(event.target.value)}
                disabled={versionsLoading || Boolean(versionsError)}
                className={inputClassName}
              >
                <option value="">{versionsLoading ? "Loading versions..." : "No version selected"}</option>
                {sinceVersion && !activeVersions.some((version) => version.version === sinceVersion) && (
                  <option value={sinceVersion} disabled>
                    {sinceVersion} (not an active version)
                  </option>
                )}
                {activeVersions.map((version) => (
                  <option key={version.id} value={version.version}>{version.version}</option>
                ))}
              </select>
              <DocsFieldError message={fieldErrors.since_version} />
            </label>
            {versionsError && <DocsError error={versionsError} fallback="Unable to load documentation versions." />}
            <DocsRichContentField
              key={`quick-example-field-${editing?.id ?? "new"}`}
              label="Quick example"
              labelId="quick-example-label"
              value={quickExample}
              keyPrefix={`api-ref-form-quick-${editing?.id ?? "new"}`}
              emptyMessage="Add a formatted example to preview how it renders on the Docs page."
              error={fieldErrors.quick_example}
            >
              <RichTextEditor
                key={`quick-example-${editing?.id ?? "new"}`}
                value={quickExample}
                onChange={setQuickExample}
                placeholder="Add a formatted example; use a code block for Python."
              />
            </DocsRichContentField>
            <DocsControlledCodeInputField
              key={`constructor-signature-${editing?.id ?? "new"}`}
              name="constructor_signature"
              label="Constructor signature"
              initialValue={editing?.constructor_signature ?? ""}
              previewLabel="Constructor"
              placeholder="Request(scope: dict[str, Any])"
              error={fieldErrors.constructor_signature}
            />
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Constructor description</span>
              <textarea name="constructor_description" rows={2} defaultValue={editing?.constructor_description ?? ""} className={inputClassName} />
              <DocsFieldError message={fieldErrors.constructor_description} />
            </label>
            {([
              ["properties", "Properties"],
              ["methods", "Methods"],
              ["validation", "Validation"],
              ["examples", "Examples"],
            ] as const).map(([field, label]) => (
              <DocsMarkdownField
                key={`${field}-${editing?.id ?? "new"}`}
                name={field}
                label={label}
                initialValue={editing?.[field] ?? ""}
                keyPrefix={`api-ref-form-${field}-${editing?.id ?? "new"}`}
                rows={5}
                placeholder={field === "properties" || field === "methods" ? "| Name | Description |\n| --- | --- |\n| `request.url` | The request URL. |" : "Write Markdown content..."}
                error={fieldErrors[field]}
              />
            ))}
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="is_active" defaultChecked={editing?.is_active ?? false} className="accent-primary" />
              Published
            </label>
            <DocsFieldError message={fieldErrors.is_active} />
            <FormActions
              onCancel={closeModal}
              pending={createReference.isPending || updateReference.isPending}
            />
          </form>
        </DocsModal>
      )}
      {previewing && (
        <DocsModal
          title={previewing.name}
          onClose={() => setPreviewing(null)}
          wide
        >
          <div className="space-y-6 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-foreground-muted">
                <code className="rounded-md bg-background-alt px-2 py-0.5 font-mono text-foreground">
                  {previewing.class_name}
                </code>
                {previewing.namespace && (
                  <span className="rounded-md bg-background-alt px-2 py-0.5 font-mono">
                    {previewing.namespace}
                  </span>
                )}
                <span className="rounded-full bg-background-alt px-2.5 py-0.5 font-medium">
                  {previewing.is_active ? "Published" : "Draft"}
                </span>
                {previewing.since_version && (
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-medium text-primary">
                    Since {previewing.since_version}
                  </span>
                )}
                {(contents.find((c) => c.id === previewing.doc_id)?.title ??
                  previewing.doc?.title) && (
                  <span>
                    Doc:{" "}
                    {contents.find((c) => c.id === previewing.doc_id)?.title ??
                      previewing.doc?.title}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  const target = previewing;
                  setPreviewing(null);
                  openForm(target);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background-alt px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-primary/40"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit reference
              </button>
            </div>

            {previewing.description && (
              <p className="text-sm leading-relaxed text-foreground-muted">
                {previewing.description}
              </p>
            )}

            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground-muted">
                Import
              </h3>
              <PublishedCodeBlock
                snippet={{
                  language: "python",
                  label: "Import",
                  code: previewing.import_file,
                }}
                className="!my-0"
              />
            </div>

            {previewing.quick_example?.trim() && (
              <div className="space-y-3 border-t border-border pt-5">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-foreground-muted">
                  Quick example
                </h3>
                <PublishedRichContent
                  markdown={previewing.quick_example}
                  keyPrefix={`admin-api-ref-quick-${previewing.id}`}
                />
              </div>
            )}

            {(previewing.constructor_signature?.trim() ||
              previewing.constructor_description?.trim()) && (
              <div className="space-y-3 border-t border-border pt-5">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-foreground-muted">
                  Constructor
                </h3>
                {previewing.constructor_signature?.trim() && (
                  <PublishedCodeBlock
                    snippet={{
                      language: "python",
                      label: "Constructor",
                      code: previewing.constructor_signature,
                    }}
                    className="!my-0"
                  />
                )}
                {previewing.constructor_description?.trim() && (
                  <p className="text-sm leading-relaxed text-foreground-muted">
                    {previewing.constructor_description}
                  </p>
                )}
              </div>
            )}

            {([
              ["properties", "Properties"],
              ["methods", "Methods"],
              ["validation", "Validation"],
              ["examples", "Examples"],
            ] as const).map(([field, label]) => {
              const sectionValue = previewing[field];
              if (!sectionValue?.trim()) return null;
              return (
                <div key={field} className="space-y-3 border-t border-border pt-5">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-foreground-muted">
                    {label}
                  </h3>
                  <PublishedRichContent
                    markdown={sectionValue}
                    keyPrefix={`admin-api-ref-${field}-${previewing.id}`}
                  />
                </div>
              );
            })}
          </div>
        </DocsModal>
      )}
    </div>
  );
}
