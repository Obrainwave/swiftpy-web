import type {
  PublicDocGroupDto,
  PublicDocItemDto,
  PublicDocsApiResponse,
  PublicDocVersionDto,
} from "../types/docs.type";

function getServerApiBaseUrl(): string {
  return (
    process.env.API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://127.0.0.1:8888/v1"
  ).replace(/\/+$/, "");
}

async function fetchPublicJsonServer<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${getServerApiBaseUrl()}${path}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as PublicDocsApiResponse<T>;
    return payload?.data ?? null;
  } catch {
    return null;
  }
}

export function fetchPublicDocVersionsServer(): Promise<PublicDocVersionDto[] | null> {
  return fetchPublicJsonServer<PublicDocVersionDto[]>("/api/docs/versions");
}

export function fetchPublicDocGroupsServer(): Promise<PublicDocGroupDto[] | null> {
  return fetchPublicJsonServer<PublicDocGroupDto[]>("/api/docs/groups");
}

export function fetchPublicDocGroupBySlugServer(
  slug: string
): Promise<PublicDocGroupDto | null> {
  return fetchPublicJsonServer<PublicDocGroupDto>(
    `/api/docs/groups/${encodeURIComponent(slug)}`
  );
}

export function fetchPublicDocBySlugServer(
  slug: string,
  groupSlug?: string
): Promise<PublicDocItemDto | null> {
  const cleanGroup = groupSlug?.trim();
  const query = cleanGroup ? `?group=${encodeURIComponent(cleanGroup)}` : "";
  return fetchPublicJsonServer<PublicDocItemDto>(
    `/api/docs/content/${encodeURIComponent(slug)}${query}`
  );
}
