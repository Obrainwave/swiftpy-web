import apiClient from "@/app/api/interceptor";
import type { ApiReferenceNavigationGroup, PublicApiReference } from "../types/api-reference.type";

export async function getPublicApiReferences(
  signal?: AbortSignal
): Promise<PublicApiReference[]> {
  const { data } = await apiClient.get<{
    status: boolean;
    data: PublicApiReference[];
  }>("/api/api-references", { signal });
  if (!data.status || !Array.isArray(data.data)) {
    throw new Error("Invalid API references response.");
  }
  return data.data;
}

export async function getApiReferenceNavigation(
  signal?: AbortSignal
): Promise<ApiReferenceNavigationGroup[]> {
  const { data } = await apiClient.get<{
    status: boolean;
    data: ApiReferenceNavigationGroup[];
  }>("/api/api-reference-navigation", { signal });
  if (!data.status || !Array.isArray(data.data)) {
    throw new Error("Invalid API reference navigation response.");
  }
  return data.data;
}
