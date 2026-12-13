import { useQuery } from "@tanstack/react-query";
import {
  getPublicJob,
  getPublicJobCategories,
  getPublicJobs,
} from "../api/jobs.api";

export function usePublicJobCategories() {
  return useQuery({
    queryKey: ["public-jobs", "categories"],
    queryFn: ({ signal }) => getPublicJobCategories(signal),
    retry: false,
  });
}

export function usePublicJobs(
  filters: {
    category?: string;
    workMode?: string;
    employmentType?: string;
    search?: string;
    limit?: number;
  } = {},
) {
  return useQuery({
    queryKey: [
      "public-jobs",
      "list",
      filters.category ?? "",
      filters.workMode ?? "",
      filters.employmentType ?? "",
      filters.search ?? "",
      filters.limit ?? null,
    ],
    queryFn: ({ signal }) => getPublicJobs(filters, signal),
    retry: false,
  });
}

export function usePublicJob(slug: string) {
  return useQuery({
    queryKey: ["public-jobs", "detail", slug],
    queryFn: ({ signal }) => getPublicJob(slug, signal),
    retry: false,
  });
}
