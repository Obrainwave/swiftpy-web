import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getPublicDocBySlugApi,
  getPublicDocGroupBySlugApi,
  getPublicDocGroupsApi,
  getPublicDocVersionsApi,
} from "../api/docs.api";
import {
  buildLiveDocsDataset,
  buildPageFromLiveGroupAndDoc,
  DOC_NAV_GROUPS,
  DOC_VERSIONS,
  getDocPage,
  resolvePageFromGroupDto,
} from "../api/docs.data";
import usePublicDocStore from "../stores/doc.store";
import type {
  PublicDocGroupDto,
  PublicDocItemDto,
  PublicDocVersionDto,
  StandaloneDocSlug,
} from "../types/docs.type";

interface FlatDocRef {
  groupSlug: string;
  groupName: string;
  docSlug: string;
  title: string;
}

export interface UseDocOptions {
  standalonePage?: StandaloneDocSlug;
  initialGroupSlug?: string;
  initialDocSlug?: string;
  initialDoc?: PublicDocItemDto | null;
  initialGroup?: PublicDocGroupDto | null;
  initialVersions?: PublicDocVersionDto[] | null;
  initialGroups?: PublicDocGroupDto[] | null;
}

export function useDoc(options: UseDocOptions = {}) {
  const routeGroupSlug = options.initialGroupSlug?.trim() || "";
  const routeDocSlug = options.initialDocSlug?.trim() || "";

  const selectedVersionSlug = usePublicDocStore(
    (state) => state.selectedVersionSlug
  );
  const activeGroupSlug = usePublicDocStore((state) => state.activeGroupSlug);
  const activeDocSlug = usePublicDocStore((state) => state.activeDocSlug);
  const expandedGroups = usePublicDocStore((state) => state.expandedGroups);
  const mobileNavOpen = usePublicDocStore((state) => state.mobileNavOpen);
  const activeHeadingId = usePublicDocStore((state) => state.activeHeadingId);

  const setVersion = usePublicDocStore((state) => state.setVersion);
  const selectDoc = usePublicDocStore((state) => state.selectDoc);
  const syncRouteSelection = usePublicDocStore(
    (state) => state.syncRouteSelection
  );
  const toggleGroup = usePublicDocStore((state) => state.toggleGroup);
  const setMobileNavOpen = usePublicDocStore((state) => state.setMobileNavOpen);
  const setActiveHeadingId = usePublicDocStore(
    (state) => state.setActiveHeadingId
  );

  const versionsQuery = useQuery({
    queryKey: ["public-docs", "versions"],
    queryFn: getPublicDocVersionsApi,
    initialData: options.initialVersions ?? undefined,
    retry: false,
    staleTime: 60_000,
  });

  const groupsQuery = useQuery({
    queryKey: ["public-docs", "groups"],
    queryFn: getPublicDocGroupsApi,
    initialData: options.initialGroups ?? undefined,
    retry: false,
    staleTime: 60_000,
  });

  const isLoading =
    (versionsQuery.isLoading || groupsQuery.isLoading) &&
    !versionsQuery.data &&
    !groupsQuery.data;

  const liveDataset = useMemo(
    () =>
      buildLiveDocsDataset(
        versionsQuery.data ?? [],
        groupsQuery.data ?? []
      ),
    [versionsQuery.data, groupsQuery.data]
  );

  const effectiveGroupSlug = options.standalonePage ? "" : routeGroupSlug || activeGroupSlug;
  const effectiveDocSlug = options.standalonePage ? "" : routeGroupSlug ? routeDocSlug : activeDocSlug;

  // Fetch specific doc content by group and slug when a doc route or selected doc is active
  const docDetailQuery = useQuery({
    queryKey: ["public-docs", "content", effectiveGroupSlug, effectiveDocSlug],
    queryFn: () => getPublicDocBySlugApi(effectiveDocSlug, effectiveGroupSlug),
    enabled:
      Boolean(effectiveDocSlug) &&
      (Boolean(routeDocSlug) || Boolean(liveDataset)),
    initialData:
      options.initialDoc &&
      options.initialDoc.slug === effectiveDocSlug &&
      (!options.initialDoc.group?.slug ||
        !effectiveGroupSlug ||
        options.initialDoc.group.slug === effectiveGroupSlug)
        ? options.initialDoc
        : undefined,
    retry: false,
    staleTime: 60_000,
  });

  // Fallback fetch if someone lands directly on /docs/[groupSlug] without a doc slug
  const groupDetailQuery = useQuery({
    queryKey: ["public-docs", "group", routeGroupSlug],
    queryFn: () => getPublicDocGroupBySlugApi(routeGroupSlug),
    enabled: Boolean(routeGroupSlug) && !routeDocSlug,
    initialData:
      options.initialGroup && options.initialGroup.slug === routeGroupSlug
        ? options.initialGroup
        : undefined,
    retry: false,
    staleTime: 60_000,
  });

  const versions = liveDataset ? liveDataset.versions : DOC_VERSIONS;

  const routeVersionSlug = useMemo(() => {
    if (!routeGroupSlug || !liveDataset) return undefined;
    const versionId =
      docDetailQuery.data?.doc_version_id ??
      groupDetailQuery.data?.doc_version_id;
    if (!versionId) return undefined;
    return liveDataset.versions.find((v) => v.id === versionId)?.slug;
  }, [
    routeGroupSlug,
    liveDataset,
    docDetailQuery.data?.doc_version_id,
    groupDetailQuery.data?.doc_version_id,
  ]);

  const currentVersion = useMemo(
    () =>
      versions.find(
        (v) => v.slug === (routeVersionSlug ?? selectedVersionSlug)
      ) ?? versions[0],
    [versions, routeVersionSlug, selectedVersionSlug]
  );

  const groups = useMemo(() => {
    if (liveDataset) {
      return liveDataset.groupsByVersion[currentVersion.slug] ?? [];
    }
    if (isLoading) {
      return [];
    }
    return DOC_NAV_GROUPS;
  }, [liveDataset, currentVersion.slug, isLoading]);

  // Keep store selection synced when navigating to a URL-based doc or group route
  useEffect(() => {
    if (!routeGroupSlug) return;
    const resolvedDocSlug = routeDocSlug
      ? docDetailQuery.data?.slug || routeDocSlug
      : groupDetailQuery.data
        ? resolvePageFromGroupDto(groupDetailQuery.data).page.slug
        : "";
    syncRouteSelection(routeGroupSlug, resolvedDocSlug, routeVersionSlug);
  }, [
    routeGroupSlug,
    routeDocSlug,
    routeVersionSlug,
    docDetailQuery.data?.slug,
    groupDetailQuery.data,
    syncRouteSelection,
  ]);

  // Default to the first active doc on the root /docs landing page
  useEffect(() => {
    if (routeGroupSlug || options.standalonePage) return;
    if (groups.length === 0) return;
    const matchingGroup = groups.find((g) => g.slug === activeGroupSlug);
    const hasActiveDoc = Boolean(
      matchingGroup?.items.some((item) => item.slug === activeDocSlug)
    );
    if (!hasActiveDoc) {
      const firstGroupWithDocs =
        groups.find((g) => g.items.length > 0) ?? groups[0];
      const firstDoc = firstGroupWithDocs?.items[0];
      if (firstGroupWithDocs && firstDoc) {
        selectDoc(firstGroupWithDocs.slug, firstDoc.slug);
      } else if (firstGroupWithDocs) {
        selectDoc(firstGroupWithDocs.slug, "");
      }
    }
  }, [routeGroupSlug, options.standalonePage, groups, activeGroupSlug, activeDocSlug, selectDoc]);

  const currentDoc = useMemo(() => {
    if (
      docDetailQuery.data &&
      docDetailQuery.data.slug === effectiveDocSlug &&
      (!docDetailQuery.data.group?.slug ||
        !effectiveGroupSlug ||
        docDetailQuery.data.group.slug === effectiveGroupSlug)
    ) {
      const dto = docDetailQuery.data;
      const resolvedGroup =
        dto.group ??
        (groupsQuery.data ?? []).find((g) => g.id === dto.doc_group_id) ??
        options.initialGroup ?? {
          id: dto.doc_group_id,
          name: effectiveGroupSlug,
          slug: effectiveGroupSlug,
          doc_version_id: dto.doc_version_id,
          parent_id: null,
          description: null,
          sort_order: 0,
          icon: "book-open",
          image: null,
          example_link: null,
        };
      return buildPageFromLiveGroupAndDoc(resolvedGroup, dto);
    }

    if (
      routeGroupSlug &&
      !routeDocSlug &&
      groupDetailQuery.data &&
      groupDetailQuery.data.slug === routeGroupSlug
    ) {
      return resolvePageFromGroupDto(groupDetailQuery.data).page;
    }

    if (liveDataset) {
      if (effectiveGroupSlug) {
        if (effectiveDocSlug) {
          const exactKey = `${currentVersion.slug}:${effectiveGroupSlug}:${effectiveDocSlug}`;
          if (liveDataset.pagesByKey[exactKey]) {
            return liveDataset.pagesByKey[exactKey];
          }
        }
        const matchedGroup = (
          liveDataset.groupsByVersion[currentVersion.slug] ?? []
        ).find((g) => g.slug === effectiveGroupSlug);
        const firstGroupDoc = matchedGroup?.items[0];
        if (firstGroupDoc) {
          const groupFirstKey = `${currentVersion.slug}:${effectiveGroupSlug}:${firstGroupDoc.slug}`;
          if (liveDataset.pagesByKey[groupFirstKey]) {
            return liveDataset.pagesByKey[groupFirstKey];
          }
        }
        const groupFallbackKey = `${currentVersion.slug}:${effectiveGroupSlug}`;
        if (liveDataset.groupFallbackByKey[groupFallbackKey]) {
          return liveDataset.groupFallbackByKey[groupFallbackKey];
        }
      }

      if (!routeGroupSlug) {
        const firstGroupWithDocs =
          groups.find((g) => g.items.length > 0) ?? groups[0];
        const firstItem = firstGroupWithDocs?.items[0];
        if (firstGroupWithDocs && firstItem) {
          const fallbackKey = `${currentVersion.slug}:${firstGroupWithDocs.slug}:${firstItem.slug}`;
          if (liveDataset.pagesByKey[fallbackKey]) {
            return liveDataset.pagesByKey[fallbackKey];
          }
        }
        if (firstGroupWithDocs) {
          const groupFallbackKey = `${currentVersion.slug}:${firstGroupWithDocs.slug}`;
          if (liveDataset.groupFallbackByKey[groupFallbackKey]) {
            return liveDataset.groupFallbackByKey[groupFallbackKey];
          }
        }
      }
    }

    return getDocPage(effectiveGroupSlug, effectiveDocSlug);
  }, [
    docDetailQuery.data,
    effectiveDocSlug,
    groupsQuery.data,
    options.initialGroup,
    effectiveGroupSlug,
    routeGroupSlug,
    routeDocSlug,
    groupDetailQuery.data,
    liveDataset,
    currentVersion.slug,
    groups,
  ]);

  const flatDocs: FlatDocRef[] = useMemo(
    () =>
      groups.flatMap((group) =>
        group.items.map((item) => ({
          groupSlug: group.slug,
          groupName: group.name,
          docSlug: item.slug,
          title: item.title,
        }))
      ),
    [groups]
  );

  const { prevDoc, nextDoc } = useMemo(() => {
    const index = flatDocs.findIndex(
      (entry) =>
        entry.groupSlug === currentDoc.groupSlug &&
        entry.docSlug === currentDoc.slug
    );
    return {
      prevDoc: index > 0 ? flatDocs[index - 1] : null,
      nextDoc:
        index >= 0 && index < flatDocs.length - 1 ? flatDocs[index + 1] : null,
    };
  }, [flatDocs, currentDoc.groupSlug, currentDoc.slug]);

  return {
    versions,
    groups,
    liveDataset,
    isLoading:
      isLoading ||
      (Boolean(routeDocSlug) && docDetailQuery.isLoading && !docDetailQuery.data),
    currentVersion,
    currentDoc,
    assistantDoc:
      docDetailQuery.data?.slug === effectiveDocSlug ? docDetailQuery.data : null,
    prevDoc,
    nextDoc,
    selectedVersionSlug: currentVersion.slug,
    activeGroupSlug: options.standalonePage ? "" : routeGroupSlug || currentDoc.groupSlug,
    activeDocSlug: options.standalonePage ? "" : currentDoc.slug,
    expandedGroups,
    mobileNavOpen,
    activeHeadingId,
    setVersion,
    selectDoc,
    toggleGroup,
    setMobileNavOpen,
    setActiveHeadingId,
  };
}
