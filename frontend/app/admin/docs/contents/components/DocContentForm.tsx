"use client";

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import RichTextEditor from "@/app/components/editor/RichTextEditor";
import { parseApiError } from "@/app/api/error";
import {
  DocsError,
  DocsFieldError,
  DocsPageHeader,
  DocsPanel,
  FormActions,
  inputClassName,
} from "../../components/DocsUi";
import { useAutoSlug, useContents, useGroups, useVersions } from "../../hooks";
import type { DocContent, DocContentPayload } from "../../types/docs.type";

function DocContentFormFields({
  mode,
  initialContent = null,
  onCreateSuccessReset,
}: {
  mode: "create" | "edit";
  initialContent?: DocContent | null;
  onCreateSuccessReset?: () => void;
}) {
  const router = useRouter();
  const isEdit = mode === "edit";
  const isVisibleRef = useRef(true);
  const shouldResetOnHideRef = useRef(false);

  useLayoutEffect(() => {
    isVisibleRef.current = true;
    if (shouldResetOnHideRef.current) {
      shouldResetOnHideRef.current = false;
      onCreateSuccessReset?.();
    }
    return () => {
      isVisibleRef.current = false;
      if (shouldResetOnHideRef.current) {
        shouldResetOnHideRef.current = false;
        onCreateSuccessReset?.();
      }
    };
  }, [onCreateSuccessReset]);
  const {
    versionId: storeVersionId,
    groupId: storeGroupId,
    createContent,
    updateContent,
  } = useContents();
  const {
    groups,
    isLoading: groupsLoading,
    error: groupsError,
  } = useGroups();
  const {
    versions,
    isLoading: versionsLoading,
    error: versionsError,
  } = useVersions();

  const titleSlug = useAutoSlug(
    initialContent?.title ?? "",
    initialContent?.slug ?? "",
  );

  const initialGroup = initialContent
    ? groups.find((g) => g.id === initialContent.doc_group_id)
    : undefined;

  const [formVersionId, setFormVersionId] = useState(
    initialContent
      ? String(
          initialGroup?.doc_version_id ?? initialContent.doc_version_id ?? "",
        )
      : "",
  );
  const [formGroupId, setFormGroupId] = useState(
    initialContent?.doc_group_id ? String(initialContent.doc_group_id) : "",
  );
  const [formContent, setFormContent] = useState(initialContent?.content ?? "");
  const [formContentError, setFormContentError] = useState("");

  const resolvedVersionId =
    formVersionId ||
    (initialGroup?.doc_version_id
      ? String(initialGroup.doc_version_id)
      : "") ||
    (storeVersionId !== "all" ? storeVersionId : "") ||
    (versions[0] ? String(versions[0].id) : "");

  const availableGroups = groups.filter(
    (group) => group.doc_version_id === Number(resolvedVersionId),
  );

  const resolvedGroupId =
    (formGroupId &&
    availableGroups.some((group) => String(group.id) === formGroupId)
      ? formGroupId
      : "") ||
    (storeGroupId !== "all" &&
    availableGroups.some((group) => String(group.id) === storeGroupId)
      ? storeGroupId
      : "") ||
    (availableGroups[0] ? String(availableGroups[0].id) : "");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!formContent.trim()) {
      setFormContentError("Content is required.");
      return;
    }
    setFormContentError("");
    const form = new FormData(event.currentTarget);
    const rawSort = String(form.get("sort_order") ?? "").trim();
    const sortOrder = rawSort ? Number(rawSort) : 0;

    const payload: DocContentPayload = {
      title: String(form.get("title") ?? "").trim(),
      slug: String(form.get("slug") ?? "").trim() || null,
      content: formContent,
      doc_group_id: Number(resolvedGroupId),
      sort_order: Number.isFinite(sortOrder) && sortOrder >= 0 ? sortOrder : 0,
      is_active: form.get("is_active") === "on",
    };

    if (isEdit && initialContent) {
      updateContent.mutate(
        { id: initialContent.id, ...payload },
        { onSuccess: () => router.push("/admin/docs/contents") },
      );
    } else {
      createContent.mutate(payload, {
        onSuccess: () => {
          if (isVisibleRef.current) {
            shouldResetOnHideRef.current = true;
          } else {
            onCreateSuccessReset?.();
          }
          router.push("/admin/docs/contents");
        },
      });
    }
  };

  const mutationError = createContent.error ?? updateContent.error;
  const parsedMutationError = mutationError
    ? parseApiError(mutationError, "Unable to save the content.")
    : null;
  const fieldErrors = parsedMutationError?.fieldErrors ?? {};

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <Link
          href="/admin/docs/contents"
          className="inline-flex items-center gap-2 text-sm font-semibold text-foreground-muted transition hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          All documentation contents
        </Link>
      </div>

      <DocsPageHeader
        title={isEdit ? "Edit documentation content" : "Add documentation content"}
        description={
          isEdit
            ? "Update version placement, group membership, and documentation copy."
            : "Write and publish a new documentation page."
        }
      />

      {groupsError && (
        <DocsError
          error={groupsError}
          fallback="Unable to load documentation groups."
        />
      )}
      {versionsError && (
        <DocsError
          error={versionsError}
          fallback="Unable to load documentation versions."
        />
      )}
      {groups.length === 0 && !groupsLoading && !versionsLoading && !groupsError && (
        <p className="rounded-xl border border-secondary/30 bg-secondary/5 px-4 py-3 text-sm text-foreground-muted">
          Create a documentation group before adding content.
        </p>
      )}
      {mutationError && (
        <DocsError
          error={mutationError}
          fallback="Unable to save the content."
          scrollIntoViewOnChange
        />
      )}

      <DocsPanel>
        <form onSubmit={submit} className="space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Title</span>
              <input
                name="title"
                required
                minLength={5}
                value={titleSlug.source}
                onChange={(event) =>
                  titleSlug.handleSourceChange(event.target.value)
                }
                className={inputClassName}
              />
              <DocsFieldError message={fieldErrors.title} />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Slug</span>
              <input
                name="slug"
                value={titleSlug.slug}
                onChange={(event) =>
                  titleSlug.handleSlugChange(event.target.value)
                }
                className={inputClassName}
                placeholder="installation"
              />
              <DocsFieldError message={fieldErrors.slug} />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Version</span>
              <select
                value={resolvedVersionId}
                onChange={(event) => {
                  const selectedVersionId = event.target.value;
                  setFormVersionId(selectedVersionId);
                  setFormGroupId(
                    String(
                      groups.find(
                        (group) =>
                          group.doc_version_id === Number(selectedVersionId),
                      )?.id ?? "",
                    ),
                  );
                }}
                className={inputClassName}
                disabled={versionsLoading || versions.length === 0}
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
              <span className="text-sm font-medium">Group</span>
              <select
                value={resolvedGroupId}
                onChange={(event) => setFormGroupId(event.target.value)}
                required
                className={inputClassName}
                disabled={groupsLoading || availableGroups.length === 0}
              >
                {availableGroups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
              <DocsFieldError message={fieldErrors.doc_group_id} />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Sort order</span>
              <input
                key={`sort-${initialContent?.id ?? "new"}`}
                name="sort_order"
                type="number"
                min={0}
                defaultValue={initialContent?.sort_order ?? 0}
                className={inputClassName}
              />
              <DocsFieldError message={fieldErrors.sort_order} />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-medium">Content</span>
            <RichTextEditor
              key={`content-body-${initialContent?.id ?? "new"}`}
              value={formContent}
              onChange={setFormContent}
              placeholder="Write the documentation page content..."
            />
            <DocsFieldError
              message={fieldErrors.content ?? (formContentError || undefined)}
            />
          </div>

          <div className="space-y-1">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                key={`active-${initialContent?.id ?? "new"}`}
                type="checkbox"
                name="is_active"
                defaultChecked={initialContent?.is_active ?? true}
                className="h-4 w-4 accent-primary"
              />
              Active
            </label>
            <DocsFieldError message={fieldErrors.is_active} />
          </div>

          <FormActions
            onCancel={() => router.push("/admin/docs/contents")}
            pending={createContent.isPending || updateContent.isPending}
          />
        </form>
      </DocsPanel>
    </div>
  );
}

/**
 * Render the documentation content form and reset create-mode state across
 * Next.js Activity preservation on both fresh navigations and post-create history returns.
 */
export default function DocContentForm({
  mode,
  initialContent = null,
}: {
  mode: "create" | "edit";
  initialContent?: DocContent | null;
}) {
  const router = useRouter();
  const [createSession, setCreateSession] = useState(0);
  const handleCreateReset = useCallback(() => {
    setCreateSession((current) => current + 1);
  }, []);

  const formKey =
    mode === "edit"
      ? `edit-${initialContent?.id ?? "existing"}`
      : `create-${router.bfcacheId ?? "static"}-${createSession}`;

  return (
    <DocContentFormFields
      key={formKey}
      mode={mode}
      initialContent={initialContent}
      onCreateSuccessReset={mode === "create" ? handleCreateReset : undefined}
    />
  );
}
