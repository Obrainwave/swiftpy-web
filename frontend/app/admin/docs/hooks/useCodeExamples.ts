import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createCodeExampleApi,
  deleteCodeExampleApi,
  getCodeExamplesApi,
  updateCodeExampleApi,
} from "../api/docs.api";
import type { CodeExamplePayload } from "../types/docs.type";

export function useCodeExamples() {
  const queryClient = useQueryClient();
  const examplesQuery = useQuery({
    queryKey: ["admin-docs", "code-examples"],
    queryFn: getCodeExamplesApi,
  });
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["admin-docs"] });

  return {
    ...examplesQuery,
    examples: examplesQuery.data ?? [],
    createExample: useMutation({
      mutationFn: createCodeExampleApi,
      onSuccess: refresh,
    }),
    updateExample: useMutation({
      mutationFn: updateCodeExampleApi,
      onSuccess: refresh,
    }),
    deleteExample: useMutation({
      mutationFn: deleteCodeExampleApi,
      onSuccess: refresh,
    }),
  };
}

export type CodeExampleFormValues = CodeExamplePayload;
