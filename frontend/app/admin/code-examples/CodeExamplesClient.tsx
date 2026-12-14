"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ExternalLink, Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import {
  DocsError,
  DocsFieldError,
  DocsModal,
  DocsPageHeader,
  DocsPanel,
  DocsStatus,
  FormActions,
  inputClassName,
} from "@/app/admin/docs/components/DocsUi";
import { parseApiError } from "@/app/api/error";
import { useAutoSlug, useCodeExamples, useContents } from "@/app/admin/docs/hooks";
import type {
  CodeExample,
  CodeExamplePayload,
} from "@/app/admin/docs/types/docs.type";
import {
  DOC_GROUP_ICON_OPTIONS,
  getDocGroupIcon,
} from "@/lib/docs/group-icons";
import {
  DocsCodeBlockPreviewField,
  DocsRichContentField,
} from "@/app/admin/docs/components/DocsContentPreview";
import { PublishedCodeBlock } from "@/app/components/editor/PublishedCodeBlock";
import { PublishedRichContent } from "@/app/components/editor/PublishedRichContent";
import RichTextEditor from "@/app/components/editor/RichTextEditor";
import { GradientButton } from "@/app/components/utils";

export default function CodeExamplesClient() {
  const {
    examples,
    isLoading,
    error,
    createExample,
    updateExample,
    deleteExample,
  } = useCodeExamples();
  const {
    contents,
    isLoading: contentsLoading,
    error: contentsError,
  } = useContents();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CodeExample | null>(null);
  const [previewing, setPreviewing] = useState<CodeExample | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [content, setContent] = useState("");
  const [formIcon, setFormIcon] = useState("");
  const [isActive, setIsActive] = useState(true);
  const titleSlug = useAutoSlug();

  const filteredExamples = useMemo(() => {
    const term = search.trim().toLowerCase();
    return examples.filter((example) =>
      `${example.title} ${example.slug} ${example.code} ${example.content ?? ""} ${example.github_url ?? ""}`
        .toLowerCase()
        .includes(term)
    );
  }, [examples, search]);

  const openForm = (example?: CodeExample) => {
    setEditing(example ?? null);
    setCode(example?.code ?? "");
    setCodeError("");
    setContent(example?.content ?? "");
    setFormIcon(example?.icon ?? "");
    setIsActive(example?.is_active ?? true);
    titleSlug.reset(example?.title ?? "", example?.slug ?? "");
    createExample.reset();
    updateExample.reset();
    setModalOpen(true);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!code.trim()) {
      setCodeError("Code is required.");
      return;
    }
    setCodeError("");
    const values = new FormData(event.currentTarget);
    const docValue = String(values.get("doc_id") ?? "");
    const payload: CodeExamplePayload = {
      doc_id: docValue ? Number(docValue) : null,
      title: titleSlug.source.trim(),
      slug: titleSlug.slug.trim(),
      icon: formIcon.trim() || null,
      code,
      content: content.trim() || null,
      github_url: String(values.get("github_url") ?? "").trim() || null,
      is_active: isActive,
    };

    if (editing) {
      updateExample.mutate(
        { id: editing.id, ...payload },
        { onSuccess: () => setModalOpen(false) }
      );
    } else {
      createExample.mutate(payload, { onSuccess: () => setModalOpen(false) });
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    createExample.reset();
    updateExample.reset();
  };

  const mutationError = createExample.error ?? updateExample.error;
  const fieldErrors = mutationError
    ? parseApiError(mutationError, "Unable to save the code example.").fieldErrors
    : {};

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <DocsPageHeader
        title="Code examples"
        description="Manage reusable code samples for your documentation."
        action={
          <GradientButton
            size="sm"
            rounded="sm"
            onClick={() => openForm()}
            className="flex-row items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            <div className="flex items-center justify-center gap-1">
              <Plus className="h-4 w-4" />
              Add code example
            </div>
          </GradientButton>
        }
      />

      {error && (
        <DocsError error={error} fallback="Unable to load code examples." />
      )}
      {contentsError && (
        <DocsError error={contentsError} fallback="Unable to load documentation pages." />
      )}
      {deleteExample.error && (
        <DocsError
          error={deleteExample.error}
          fallback="Unable to delete the code example."
        />
      )}

      <DocsPanel>
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-foreground">All code examples</h2>
            <p className="mt-0.5 text-xs text-foreground-muted">
              {filteredExamples.length} shown · {examples.length} total
            </p>
          </div>
          <label className="relative block w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search code examples..."
              className={`${inputClassName} pl-9`}
              aria-label="Search code examples"
            />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-background-alt text-xs uppercase tracking-wide text-foreground-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Example</th>
                <th className="px-5 py-3 font-semibold">Documentation page</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Source</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading || contentsLoading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-foreground-muted">
                    Loading code examples...
                  </td>
                </tr>
              ) : filteredExamples.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-foreground-muted">
                    {search ? "No code examples match your search." : "No code examples yet."}
                  </td>
                </tr>
              ) : (
                filteredExamples.map((example) => {
                  const doc = contents.find((contentItem) => contentItem.id === example.doc_id);
                  const ExampleIcon = getDocGroupIcon(example.icon);
                  return (
                    <tr key={example.id} className="transition hover:bg-background-alt/60">
                      <td className="px-5 py-4">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="mt-0.5 rounded-lg bg-primary/10 p-2 text-primary">
                            <ExampleIcon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-foreground">
                              {example.title}
                            </p>
                            <p className="mt-1 truncate text-xs text-foreground-muted">
                              {example.slug}
                            </p>
                            <PublishedCodeBlock
                              snippet={{
                                language: "python",
                                label: "Python",
                                code: example.code,
                              }}
                              className="!my-2 max-w-xl [&_pre]:max-h-40 [&_pre]:overflow-y-auto [&_pre]:px-3.5 [&_pre]:py-3 [&_pre]:text-xs"
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-foreground-muted">
                        {doc?.title ?? example.doc?.title ?? "—"}
                      </td>
                      <td className="px-5 py-4">
                        <DocsStatus active={example.is_active} />
                      </td>
                      <td className="px-5 py-4">
                        {example.github_url ? (
                          <a
                            href={example.github_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-primary hover:underline"
                          >
                            GitHub
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        ) : (
                          <span className="text-foreground-muted">—</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewing(example)}
                            aria-label={`Preview ${example.title}`}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openForm(example)}
                            aria-label={`Edit ${example.title}`}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete "${example.title}"?`)) {
                                deleteExample.mutate(example.id);
                              }
                            }}
                            aria-label={`Delete ${example.title}`}
                            disabled={deleteExample.isPending}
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
          title={editing ? "Edit code example" : "Add code example"}
          onClose={closeModal}
          wide
        >
          {mutationError && (
            <div className="px-5 pt-4">
              <DocsError
                error={mutationError}
                fallback="Unable to save the code example."
                scrollIntoViewOnChange
              />
            </div>
          )}
          <form onSubmit={submit} className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Title</span>
                <input
                  required
                  maxLength={255}
                  value={titleSlug.source}
                  onChange={(event) => titleSlug.handleSourceChange(event.target.value)}
                  className={inputClassName}
                />
                <DocsFieldError message={fieldErrors.title} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Slug</span>
                <input
                  required
                  maxLength={255}
                  value={titleSlug.slug}
                  onChange={(event) => titleSlug.handleSlugChange(event.target.value)}
                  className={inputClassName}
                  placeholder="create-a-router"
                />
                <DocsFieldError message={fieldErrors.slug} />
              </label>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Sidebar icon</span>
                {formIcon && (
                  <button
                    type="button"
                    onClick={() => setFormIcon("")}
                    className="cursor-pointer text-xs font-medium text-foreground-muted hover:text-primary"
                  >
                    Clear ({formIcon})
                  </button>
                )}
              </div>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 md:grid-cols-10">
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
                      className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border p-2.5 text-[10px] transition ${selected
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
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Documentation page</span>
              <select
                name="doc_id"
                defaultValue={editing?.doc_id ?? ""}
                className={inputClassName}
              >
                <option value="">No associated page</option>
                {contents.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.title}
                  </option>
                ))}
              </select>
              <DocsFieldError message={fieldErrors.doc_id} />
            </label>
            <DocsCodeBlockPreviewField
              key={`code-field-${editing?.id ?? "new"}`}
              label={
                <>
                  Code <span className="text-red-500">*</span>
                </>
              }
              htmlFor="code-example-code-input"
              code={code}
              error={fieldErrors.code ?? (codeError || undefined)}
            >
              <textarea
                id="code-example-code-input"
                required
                rows={12}
                value={code}
                onChange={(event) => {
                  setCode(event.target.value);
                  if (event.target.value.trim()) setCodeError("");
                }}
                className={`${inputClassName} min-h-56 resize-y font-mono text-xs leading-relaxed`}
                placeholder={"from swiftpy.http.router import Router\n\nrouter = Router()"}
              />
            </DocsCodeBlockPreviewField>
            <DocsRichContentField
              key={`content-field-${editing?.id ?? "new"}`}
              label="Content (optional)"
              labelId="code-example-content-label"
              value={content}
              keyPrefix={`code-example-form-content-${editing?.id ?? "new"}`}
              emptyMessage="Add an explanation to preview how it renders on the Docs page."
              error={fieldErrors.content}
            >
              <RichTextEditor
                key={`code-example-content-${editing?.id ?? "new"}`}
                value={content}
                onChange={setContent}
                placeholder="Add an explanation or notes for this code example..."
              />
            </DocsRichContentField>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">GitHub URL</span>
                <input
                  name="github_url"
                  type="url"
                  maxLength={255}
                  defaultValue={editing?.github_url ?? ""}
                  className={inputClassName}
                  placeholder="https://github.com/..."
                />
                <DocsFieldError message={fieldErrors.github_url} />
              </label>
              <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(event) => setIsActive(event.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Active
              </label>
            </div>
            <DocsFieldError message={fieldErrors.is_active} />
            <FormActions
              onCancel={closeModal}
              pending={createExample.isPending || updateExample.isPending}
            />
          </form>
        </DocsModal>
      )}
      {previewing && (
        <DocsModal
          title={previewing.title}
          onClose={() => setPreviewing(null)}
          wide
        >
          <div className="space-y-6 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-foreground-muted">
                <code className="rounded-md bg-background-alt px-2 py-0.5 font-mono text-foreground">
                  {previewing.slug}
                </code>
                <span className="rounded-full bg-background-alt px-2.5 py-0.5 font-medium">
                  {previewing.is_active ? "Active" : "Inactive"}
                </span>
                {previewing.github_url && (
                  <a
                    href={previewing.github_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    GitHub <ExternalLink className="h-3 w-3" />
                  </a>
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
                Edit example
              </button>
            </div>

            <PublishedCodeBlock
              snippet={{
                language: "python",
                label: "Python",
                code: previewing.code,
              }}
              className="!my-0"
            />

            {previewing.content?.trim() && (
              <div className="space-y-3 border-t border-border pt-5">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-foreground-muted">
                  Explanation
                </h3>
                <PublishedRichContent
                  markdown={previewing.content}
                  keyPrefix={`admin-code-example-${previewing.id}`}
                />
              </div>
            )}
          </div>
        </DocsModal>
      )}
    </div>
  );
}
