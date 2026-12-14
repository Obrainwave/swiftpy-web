import apiClient from "@/app/api/interceptor";
import type { ApiResponse } from "@/app/admin/docs/types/docs.type";
import {
  fetchAllPaginatedPages,
  normalizePaginatedResponse,
  type PaginatedResponse,
} from "@/lib/api/pagination";
import type {
  Job,
  JobCategory,
  JobCategoryPayload,
  JobPayload,
} from "../types/job.type";

export async function getJobCategoriesPageApi(
  params: {
    page?: number;
    perPage?: number;
    search?: string;
    isActive?: boolean;
  } = {},
): Promise<PaginatedResponse<JobCategory>> {
  const perPage = params.perPage ?? 20;
  const search = params.search?.trim();
  const { data } = await apiClient.get<
    ApiResponse<PaginatedResponse<JobCategory> | JobCategory[]>
  >("/admin/job-categories", {
    params: {
      page: params.page ?? 1,
      per_page: perPage,
      ...(search ? { search } : {}),
      ...(params.isActive !== undefined ? { is_active: params.isActive } : {}),
    },
  });
  return normalizePaginatedResponse(data.data, perPage);
}

export const getJobCategoriesApi = () =>
  fetchAllPaginatedPages(
    (page) => getJobCategoriesPageApi({ page, perPage: 100 }),
    100,
  );

export async function createJobCategoryApi(
  payload: JobCategoryPayload,
): Promise<JobCategory> {
  const { data } = await apiClient.post<ApiResponse<JobCategory>>(
    "/admin/job-categories/create",
    payload,
  );
  return data.data;
}

export async function updateJobCategoryApi({
  id,
  ...payload
}: JobCategoryPayload & { id: number }): Promise<JobCategory> {
  const { data } = await apiClient.put<ApiResponse<JobCategory>>(
    `/admin/job-categories/${id}/update`,
    payload,
  );
  return data.data;
}

export async function deleteJobCategoryApi(id: number): Promise<boolean> {
  const { data } = await apiClient.delete<ApiResponse<boolean>>(
    `/admin/job-categories/${id}/delete`,
  );
  return data.data;
}

export async function getJobsPageApi(
  params: {
    page?: number;
    perPage?: number;
    search?: string;
    status?: string;
    categoryId?: string;
    workMode?: string;
  } = {},
): Promise<PaginatedResponse<Job>> {
  const perPage = params.perPage ?? 20;
  const search = params.search?.trim();
  const { data } = await apiClient.get<
    ApiResponse<PaginatedResponse<Job> | Job[]>
  >("/admin/jobs", {
    params: {
      page: params.page ?? 1,
      per_page: perPage,
      ...(search ? { search } : {}),
      ...(params.status && params.status !== "all"
        ? { status: params.status }
        : {}),
      ...(params.categoryId && params.categoryId !== "all"
        ? { job_category_id: params.categoryId }
        : {}),
      ...(params.workMode && params.workMode !== "all"
        ? { work_mode: params.workMode }
        : {}),
    },
  });
  return normalizePaginatedResponse(data.data, perPage);
}

export async function getJobApi(id: number): Promise<Job> {
  const { data } = await apiClient.get<ApiResponse<Job>>(`/admin/jobs/${id}`);
  return data.data;
}

export async function createJobApi(payload: JobPayload): Promise<Job> {
  const { data } = await apiClient.post<ApiResponse<Job>>(
    "/admin/jobs/create",
    payload,
  );
  return data.data;
}

export async function updateJobApi({
  id,
  ...payload
}: JobPayload & { id: number }): Promise<Job> {
  const { data } = await apiClient.put<ApiResponse<Job>>(
    `/admin/jobs/${id}/update`,
    payload,
  );
  return data.data;
}

export async function deleteJobApi(id: number): Promise<boolean> {
  const { data } = await apiClient.delete<ApiResponse<boolean>>(
    `/admin/jobs/${id}/delete`,
  );
  return data.data;
}
