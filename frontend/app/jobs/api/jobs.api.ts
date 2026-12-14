import apiClient from "@/app/api/interceptor";
import type {
  JobApiResponse,
  PublicJob,
  PublicJobCategory,
} from "../types/job.type";

export async function getPublicJobCategories(
  signal?: AbortSignal,
): Promise<PublicJobCategory[]> {
  const { data } = await apiClient.get<JobApiResponse<PublicJobCategory[]>>(
    "/api/jobs/categories",
    { signal },
  );
  if (!data.status || !Array.isArray(data.data)) {
    throw new Error("Invalid job categories response.");
  }
  return data.data;
}

export async function getPublicJobs(
  filters: {
    category?: string;
    workMode?: string;
    employmentType?: string;
    search?: string;
    limit?: number;
  } = {},
  signal?: AbortSignal,
): Promise<PublicJob[]> {
  const { data } = await apiClient.get<JobApiResponse<PublicJob[]>>(
    "/api/jobs",
    {
      params: {
        ...(filters.category ? { category: filters.category } : {}),
        ...(filters.workMode ? { work_mode: filters.workMode } : {}),
        ...(filters.employmentType
          ? { employment_type: filters.employmentType }
          : {}),
        ...(filters.search ? { search: filters.search } : {}),
        ...(filters.limit ? { limit: filters.limit } : {}),
      },
      signal,
    },
  );
  if (!data.status || !Array.isArray(data.data)) {
    throw new Error("Invalid jobs response.");
  }
  return data.data;
}

export async function getPublicJob(
  slug: string,
  signal?: AbortSignal,
): Promise<PublicJob> {
  const { data } = await apiClient.get<JobApiResponse<PublicJob>>(
    `/api/jobs/${encodeURIComponent(slug)}`,
    { signal },
  );
  if (!data.status || !data.data) {
    throw new Error("Invalid job response.");
  }
  return data.data;
}
