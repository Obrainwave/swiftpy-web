import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { normalizePaginatedResponse } from "@/lib/api/pagination";
import {
  createDocGroupApi,
  deleteDocGroupApi,
  getDocGroupsApi,
  getDocGroupsPageApi,
  updateDocGroupApi,
} from "../api/docs.api";
import useGroupStore from "../stores/group.store";
import type { DocGroupPayload } from "../types/docs.type";

function useGroupMutations() {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["admin-docs"] });

  return {
    createGroup: useMutation({
      mutationFn: createDocGroupApi,
      onSuccess: refresh,
    }),
    updateGroup: useMutation({
      mutationFn: updateDocGroupApi,
      onSuccess: refresh,
    }),
    deleteGroup: useMutation({
      mutationFn: deleteDocGroupApi,
      onSuccess: refresh,
    }),
  };
}

export function useGroups() {
  const search = useGroupStore((state) => state.search);
  const versionId = useGroupStore((state) => state.versionId);
  const setSearch = useGroupStore((state) => state.setSearch);
  const setVersionId = useGroupStore((state) => state.setVersionId);
  const groupsQuery = useQuery({
    queryKey: ["admin-docs", "groups"],
    queryFn: getDocGroupsApi,
  });

  return {
    ...groupsQuery,
    groups: groupsQuery.data ?? [],
    search,
    versionId,
    setSearch,
    setVersionId,
    ...useGroupMutations(),
  };
}

export function usePaginatedGroups(
  params: {
    page?: number;
    perPage?: number;
    search?: string;
    versionId?: string;
  } = {},
) {
  const page = params.page ?? 1;
  const perPage = params.perPage ?? 20;
  const search = params.search ?? "";
  const versionId = params.versionId ?? "all";
  const query = useQuery({
    queryKey: [
      "admin-docs",
      "groups",
      "page",
      page,
      perPage,
      search,
      versionId,
    ],
    queryFn: () => getDocGroupsPageApi({ page, perPage, search, versionId }),
  });
  const pagination = normalizePaginatedResponse(query.data ?? [], perPage);

  return {
    ...query,
    groups: pagination.data,
    pagination,
  };
}

export type GroupFormValues = DocGroupPayload;
