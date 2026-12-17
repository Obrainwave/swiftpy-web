import apiClient from "@/app/api/interceptor";
import type {
  PublicDocGroupDto,
  PublicDocItemDto,
  PublicDocsApiResponse,
  PublicDocVersionDto,
} from "../types/docs.type";

export async function getPublicDocVersionsApi(): Promise<PublicDocVersionDto[]> {
  const { data } = await apiClient.get<
    PublicDocsApiResponse<PublicDocVersionDto[]>
  >("/api/docs/versions");
  return Array.isArray(data?.data) ? data.data : [];
}

export async function getPublicDocGroupsApi(): Promise<PublicDocGroupDto[]> {
  const { data } = await apiClient.get<
    PublicDocsApiResponse<PublicDocGroupDto[]>
  >("/api/docs/groups");
  return Array.isArray(data?.data) ? data.data : [];
}

export async function getPublicDocGroupsByVersionApi(
  versionId: number
): Promise<PublicDocGroupDto[]> {
  const { data } = await apiClient.get<
    PublicDocsApiResponse<PublicDocGroupDto[]>
  >(`/api/docs/groups/${versionId}/version`);
  return Array.isArray(data?.data) ? data.data : [];
}

export async function getPublicDocBySlugApi(
  slug: string,
  groupSlug?: string
): Promise<PublicDocItemDto | null> {
  try {
    const cleanGroup = groupSlug?.trim();
    const { data } = await apiClient.get<
      PublicDocsApiResponse<PublicDocItemDto>
    >(`/api/docs/content/${encodeURIComponent(slug)}`, {
      params: cleanGroup ? { group: cleanGroup } : undefined,
    });
    return data?.data ?? null;
  } catch {
    return null;
  }
}

export async function getPublicDocGroupBySlugApi(
  slug: string
): Promise<PublicDocGroupDto | null> {
  try {
    const { data } = await apiClient.get<
      PublicDocsApiResponse<PublicDocGroupDto>
    >(`/api/docs/groups/${encodeURIComponent(slug)}`);
    return data?.data ?? null;
  } catch {
    return null;
  }
}
