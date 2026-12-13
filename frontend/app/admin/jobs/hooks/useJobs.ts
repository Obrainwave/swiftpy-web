import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createJobApi,
  createJobCategoryApi,
  deleteJobApi,
  deleteJobCategoryApi,
  getJobApi,
  getJobCategoriesApi,
  getJobCategoriesPageApi,
  getJobsPageApi,
  updateJobApi,
  updateJobCategoryApi,
} from "../api/job.api";
import { normalizePaginatedResponse } from "@/lib/api/pagination";

const JOBS_QUERY_KEY = ["admin-jobs"];
const PUBLIC_JOBS_QUERY_KEY = ["public-jobs"];

function useRefreshJobs() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: JOBS_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: PUBLIC_JOBS_QUERY_KEY });
  };
}

export function useJobCategories() {
  const refresh = useRefreshJobs();
  const query = useQuery({
    queryKey: [...JOBS_QUERY_KEY, "categories"],
    queryFn: getJobCategoriesApi,
  });
  return {
    ...query,
    categories: query.data ?? [],
    createCategory: useMutation({
      mutationFn: createJobCategoryApi,
      onSuccess: refresh,
    }),
    updateCategory: useMutation({
      mutationFn: updateJobCategoryApi,
      onSuccess: refresh,
    }),
    deleteCategory: useMutation({
      mutationFn: deleteJobCategoryApi,
      onSuccess: refresh,
    }),
  };
}

export function usePaginatedJobCategories(
  params: { page?: number; perPage?: number; search?: string } = {},
) {
  const page = params.page ?? 1;
  const perPage = params.perPage ?? 20;
  const search = params.search ?? "";
  const query = useQuery({
    queryKey: [...JOBS_QUERY_KEY, "categories", "page", page, perPage, search],
    queryFn: () => getJobCategoriesPageApi({ page, perPage, search }),
  });
  const pagination = normalizePaginatedResponse(query.data ?? [], perPage);
  return {
    ...query,
    categories: pagination.data,
    pagination,
  };
}

export function usePaginatedJobs(
  params: {
    page?: number;
    perPage?: number;
    search?: string;
    status?: string;
    categoryId?: string;
    workMode?: string;
  } = {},
) {
  const page = params.page ?? 1;
  const perPage = params.perPage ?? 20;
  const search = params.search ?? "";
  const status = params.status ?? "all";
  const categoryId = params.categoryId ?? "all";
  const workMode = params.workMode ?? "all";

  const query = useQuery({
    queryKey: [
      ...JOBS_QUERY_KEY,
      "list",
      "page",
      page,
      perPage,
      search,
      status,
      categoryId,
      workMode,
    ],
    queryFn: () =>
      getJobsPageApi({
        page,
        perPage,
        search,
        status,
        categoryId,
        workMode,
      }),
  });
  const pagination = normalizePaginatedResponse(query.data ?? [], perPage);
  return {
    ...query,
    jobs: pagination.data,
    pagination,
  };
}

export function useJob(id: number) {
  return useQuery({
    queryKey: [...JOBS_QUERY_KEY, "detail", id],
    queryFn: () => getJobApi(id),
    enabled: Number.isFinite(id),
  });
}

export function useJobMutations() {
  const refresh = useRefreshJobs();
  return {
    createJob: useMutation({ mutationFn: createJobApi, onSuccess: refresh }),
    updateJob: useMutation({ mutationFn: updateJobApi, onSuccess: refresh }),
    deleteJob: useMutation({ mutationFn: deleteJobApi, onSuccess: refresh }),
  };
}
