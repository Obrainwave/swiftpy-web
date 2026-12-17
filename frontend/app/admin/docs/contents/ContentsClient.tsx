"use client";

import { useState } from "react";
import Link from "next/link";
import { FileText, Pencil, Plus, Search, Trash2 } from "lucide-react";
import {
  DocsError,
  DocsPageHeader,
  DocsPanel,
  DocsStatus,
  inputClassName,
} from "../components/DocsUi";
import { PaginationBar } from "@/app/components/utils/PaginationBar";
import { useGroups, usePaginatedContents, useVersions } from "../hooks";
import useContentStore from "../stores/content.store";
import { GradientButton } from "@/app/components/utils";

export default function DocContentsPage() {
  const search = useContentStore((state) => state.search);
  const versionId = useContentStore((state) => state.versionId);
  const groupId = useContentStore((state) => state.groupId);
  const setSearch = useContentStore((state) => state.setSearch);
  const setVersionId = useContentStore((state) => state.setVersionId);
  const setGroupId = useContentStore((state) => state.setGroupId);
  const [page, setPage] = useState(1);
  const {
    contents: visibleContents,
    pagination,
    isLoading,
    isFetching,
    error,
    deleteContent,
  } = usePaginatedContents({
    page,
    perPage: 20,
    search,
    versionId,
    groupId,
  });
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

  const filteredGroups =
    versionId === "all"
      ? groups
      : groups.filter((group) => group.doc_version_id === Number(versionId));

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <DocsPageHeader
        title="Documentation Contents"
        description="Organize documentation into versioned sections and topics."
        action={
          groups.length === 0 ? (
            <button
              type="button"
              disabled
              className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white opacity-50 shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Add content
            </button>
          ) : (
            <GradientButton
              size="sm"
              rounded="sm"
              href="/admin/docs/contents/create"
              className="flex-row items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary/90"
            >
              <div className="flex items-center justify-center gap-1">
                <Plus className="h-4 w-4" />
                <span>Add Content</span>
              </div>
            </GradientButton>
          )
        }
      />

      {groups.length === 0 &&
        !groupsLoading &&
        !versionsLoading &&
        !error &&
        !groupsError &&
        !versionsError && (
          <p className="rounded-xl border border-secondary/30 bg-secondary/5 px-4 py-3 text-sm text-foreground-muted">
            Create a documentation group before adding content.
          </p>
        )}
      {error && (
        <DocsError
          error={error}
          fallback="Unable to load documentation contents."
        />
      )}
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
      {deleteContent.error && (
        <DocsError
          error={deleteContent.error}
          fallback="Unable to delete the content."
        />
      )}

      <DocsPanel>
        <div className="flex flex-col gap-3 border-b border-border p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-foreground">All content</h2>
              <p className="mt-0.5 text-xs text-foreground-muted">
                {visibleContents.length} shown · {pagination.total} total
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
                placeholder="Search content..."
                className={`${inputClassName} pl-9`}
                aria-label="Search documentation content"
              />
            </label>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label>
              <span className="sr-only">Filter by version</span>
              <select
                value={versionId}
                onChange={(event) => {
                  setVersionId(event.target.value);
                  setPage(1);
                }}
                className={inputClassName}
              >
                <option value="all">All versions</option>
                {versions.map((version) => (
                  <option key={version.id} value={version.id}>
                    {version.version}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Filter by group</span>
              <select
                value={groupId}
                onChange={(event) => {
                  setGroupId(event.target.value);
                  setPage(1);
                }}
                className={inputClassName}
              >
                <option value="all">All groups</option>
                {filteredGroups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-background-alt text-xs uppercase tracking-wide text-foreground-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Page</th>
                <th className="px-5 py-3 font-semibold">Version</th>
                <th className="px-5 py-3 font-semibold">Group</th>
                <th className="px-5 py-3 font-semibold text-center">Sort Order</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading || groupsLoading || versionsLoading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-foreground-muted"
                  >
                    Loading content...
                  </td>
                </tr>
              ) : visibleContents.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-foreground-muted"
                  >
                    {search || versionId !== "all" || groupId !== "all"
                      ? "No content matches these filters."
                      : "No content pages yet."}
                  </td>
                </tr>
              ) : (
                visibleContents.map((content) => {
                  const group =
                    content.group ??
                    groups.find(
                      (candidate) => candidate.id === content.doc_group_id,
                    );
                  const version =
                    content.version ??
                    versions.find(
                      (candidate) => candidate.id === content.doc_version_id,
                    );
                  return (
                    <tr
                      key={content.id}
                      className="transition hover:bg-background-alt/60"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 rounded-lg bg-primary/10 p-2 text-primary">
                            <FileText className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground">
                              {content.title}
                            </p>
                            <p className="mt-1 max-w-md truncate text-xs text-foreground-muted">
                              {content.slug || "No slug"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-foreground-muted">
                        {version?.version ?? "—"}
                      </td>
                      <td className="px-5 py-4 text-foreground-muted">
                        {group?.name ?? "—"}
                      </td>
                      <td className="px-5 py-4 text-foreground-muted text-center">
                        {content.sort_order}
                      </td>
                      <td className="px-5 py-4">
                        <DocsStatus active={content.is_active} />
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          <Link
                            href={`/admin/docs/contents/${content.id}/edit`}
                            aria-label={`Edit ${content.title}`}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete "${content.title}"?`)) {
                                deleteContent.mutate(content.id, {
                                  onSuccess: () => {
                                    if (visibleContents.length === 1 && page > 1) {
                                      setPage((current) => Math.max(1, current - 1));
                                    }
                                  },
                                });
                              }
                            }}
                            aria-label={`Delete ${content.title}`}
                            disabled={deleteContent.isPending}
                            className="rounded-lg p-2 text-foreground-muted transition hover:bg-primary/10 hover:text-primary disabled:opacity-50"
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
          itemLabel="contents"
        />
      </DocsPanel>
    </div>
  );
}
