import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { normalizePaginatedResponse } from "@/lib/api/pagination";
import {
  createDocContentApi,
  deleteDocContentApi,
  getDocContentApi,
  getDocContentsApi,
  getDocContentsPageApi,
  updateDocContentApi,
} from "../api/docs.api";
import useContentStore from "../stores/content.store";
import type { DocContentPayload } from "../types/docs.type";

function useContentMutations() {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["admin-docs"] });

  return {
    createContent: useMutation({
      mutationFn: createDocContentApi,
      onSuccess: refresh,
    }),
    updateContent: useMutation({
      mutationFn: updateDocContentApi,
      onSuccess: refresh,
    }),
    deleteContent: useMutation({
      mutationFn: deleteDocContentApi,
      onSuccess: refresh,
    }),
  };
}

export function useDocContent(id: number) {
  return useQuery({
    queryKey: ["admin-docs", "content", id],
    queryFn: () => getDocContentApi(id),
    enabled: Number.isFinite(id),
  });
}

export function useContents() {
  const search = useContentStore((state) => state.search);
  const versionId = useContentStore((state) => state.versionId);
  const groupId = useContentStore((state) => state.groupId);
  const setSearch = useContentStore((state) => state.setSearch);
  const setVersionId = useContentStore((state) => state.setVersionId);
  const setGroupId = useContentStore((state) => state.setGroupId);
  const contentsQuery = useQuery({
    queryKey: ["admin-docs", "contents"],
    queryFn: getDocContentsApi,
  });

  return {
    ...contentsQuery,
    contents: contentsQuery.data ?? [],
    search,
    versionId,
    groupId,
    setSearch,
    setVersionId,
    setGroupId,
    ...useContentMutations(),
  };
}

export function usePaginatedContents(
  params: {
    page?: number;
    perPage?: number;
    search?: string;
    versionId?: string;
    groupId?: string;
  } = {}
) {
  const page = params.page ?? 1;
  const perPage = params.perPage ?? 20;
  const search = params.search ?? "";
  const versionId = params.versionId ?? "all";
  const groupId = params.groupId ?? "all";
  const query = useQuery({
    queryKey: [
      "admin-docs",
      "contents",
      "page",
      page,
      perPage,
      search,
      versionId,
      groupId,
    ],
    queryFn: () =>
      getDocContentsPageApi({ page, perPage, search, versionId, groupId }),
  });
  const pagination = normalizePaginatedResponse(query.data ?? [], perPage);
  const { deleteContent } = useContentMutations();

  return {
    ...query,
    contents: pagination.data,
    pagination,
    deleteContent,
  };
}

export type ContentFormValues = DocContentPayload;