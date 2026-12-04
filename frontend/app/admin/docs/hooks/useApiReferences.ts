import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createApiReferenceApi,
  deleteApiReferenceApi,
  getApiReferencesApi,
  updateApiReferenceApi,
} from "../api/docs.api";
import type { ApiReferencePayload } from "../types/docs.type";

export function useApiReferences() {
  const queryClient = useQueryClient();
  const referencesQuery = useQuery({
    queryKey: ["admin-docs", "api-references"],
    queryFn: getApiReferencesApi,
  });
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["admin-docs"] });

  return {
    ...referencesQuery,
    references: referencesQuery.data ?? [],
    createReference: useMutation({
      mutationFn: createApiReferenceApi,
      onSuccess: refresh,
    }),
    updateReference: useMutation({
      mutationFn: updateApiReferenceApi,
      onSuccess: refresh,
    }),
    deleteReference: useMutation({
      mutationFn: deleteApiReferenceApi,
      onSuccess: refresh,
    }),
  };
}

export type ApiReferenceFormValues = ApiReferencePayload;
