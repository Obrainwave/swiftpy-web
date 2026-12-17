import apiClient from "../../../api/interceptor";
import { appendOptionalImageDimensions } from "@/lib/form/image-dimensions";
import {
  fetchAllPaginatedPages,
  normalizePaginatedResponse,
  type PaginatedResponse,
} from "@/lib/api/pagination";
import type {
  ApiResponse,
  ApiReference,
  ApiReferencePayload,
  CodeExample,
  CodeExamplePayload,
  DocContent,
  DocContentPayload,
  DocGroup,
  DocGroupPayload,
  DocVersion,
  DocVersionPayload,
} from "../types/docs.type";

async function getData<T>(path: string): Promise<T> {
  const { data } = await apiClient.get<ApiResponse<T>>(path);
  return data.data;
}

async function postData<T, P>(path: string, payload: P): Promise<T> {
  const { data } = await apiClient.post<ApiResponse<T>>(path, payload);
  return data.data;
}

async function putData<T, P>(path: string, payload: P): Promise<T> {
  const { data } = await apiClient.put<ApiResponse<T>>(path, payload);
  return data.data;
}

async function deleteData(path: string): Promise<boolean> {
  const { data } = await apiClient.delete<ApiResponse<boolean>>(path);
  return data.data;
}

export const getDocVersionsApi = () =>
  getData<DocVersion[]>("/admin/docs/versions");
export const getDocVersionApi = (id: number) =>
  getData<DocVersion>(`/admin/docs/versions/${id}`);
export const createDocVersionApi = (payload: DocVersionPayload) =>
  postData<DocVersion, DocVersionPayload>("/admin/docs/versions/create", payload);
export const updateDocVersionApi = ({
  id,
  ...payload
}: DocVersionPayload & { id: number }) =>
  putData<DocVersion, DocVersionPayload>(
    `/admin/docs/versions/${id}/update`,
    payload
  );
export const deleteDocVersionApi = (id: number) =>
  deleteData(`/admin/docs/versions/${id}/delete`);

function buildDocGroupBody(
  payload: DocGroupPayload
): FormData | Omit<DocGroupPayload, "imageFile" | "width" | "height"> {
  const { imageFile, width, height, ...fields } = payload;
  if (!imageFile) {
    return fields;
  }

  const formData = new FormData();
  formData.append("name", fields.name);
  formData.append("subtitle", fields.subtitle);
  formData.append("doc_version_id", String(fields.doc_version_id));
  formData.append("sort_order", String(fields.sort_order));
  formData.append("is_active", fields.is_active ? "true" : "false");
  if (fields.slug) formData.append("slug", fields.slug);
  if (fields.parent_id !== null) formData.append("parent_id", String(fields.parent_id));
  if (fields.description !== null) formData.append("description", fields.description);
  formData.append("icon", fields.icon ?? "");
  if (fields.example_link) formData.append("example_link", fields.example_link);
  formData.append("image", imageFile);
  appendOptionalImageDimensions(formData, { width, height });
  return formData;
}

export interface GetDocGroupsPageParams {
  page?: number;
  perPage?: number;
  search?: string;
  versionId?: string;
}

export async function getDocGroupsPageApi(
  params: GetDocGroupsPageParams = {}
): Promise<PaginatedResponse<DocGroup>> {
  const perPage = params.perPage ?? 20;
  const search = params.search?.trim();
  const { data } = await apiClient.get<
    ApiResponse<PaginatedResponse<DocGroup> | DocGroup[]>
  >("/admin/docs/groups", {
    params: {
      page: params.page ?? 1,
      per_page: perPage,
      ...(search ? { search } : {}),
      ...(params.versionId && params.versionId !== "all"
        ? { doc_version_id: params.versionId }
        : {}),
    },
  });
  return normalizePaginatedResponse(data.data, perPage);
}

export const getDocGroupsApi = () =>
  fetchAllPaginatedPages(
    (page) => getDocGroupsPageApi({ page, perPage: 100 }),
    100
  );
export const getDocGroupApi = (id: number) =>
  getData<DocGroup>(`/admin/docs/groups/${id}`);
export const createDocGroupApi = async (payload: DocGroupPayload): Promise<DocGroup> => {
  const body = buildDocGroupBody(payload);
  const { data } = await apiClient.post<ApiResponse<DocGroup>>(
    "/admin/docs/groups/create",
    body,
    body instanceof FormData ? { headers: { "Content-Type": undefined } } : undefined
  );
  return data.data;
};
export const updateDocGroupApi = async ({
  id,
  ...payload
}: DocGroupPayload & { id: number }): Promise<DocGroup> => {
  const body = buildDocGroupBody(payload);
  const { data } = await apiClient.put<ApiResponse<DocGroup>>(
    `/admin/docs/groups/${id}/update`,
    body,
    body instanceof FormData ? { headers: { "Content-Type": undefined } } : undefined
  );
  return data.data;
};
export const deleteDocGroupApi = (id: number) =>
  deleteData(`/admin/docs/groups/${id}/delete`);

export interface GetDocContentsPageParams {
  page?: number;
  perPage?: number;
  search?: string;
  versionId?: string;
  groupId?: string;
}

export async function getDocContentsPageApi(
  params: GetDocContentsPageParams = {}
): Promise<PaginatedResponse<DocContent>> {
  const perPage = params.perPage ?? 20;
  const search = params.search?.trim();
  const { data } = await apiClient.get<
    ApiResponse<PaginatedResponse<DocContent> | DocContent[]>
  >("/admin/docs/contents", {
    params: {
      page: params.page ?? 1,
      per_page: perPage,
      ...(search ? { search } : {}),
      ...(params.versionId && params.versionId !== "all"
        ? { doc_version_id: params.versionId }
        : {}),
      ...(params.groupId && params.groupId !== "all"
        ? { doc_group_id: params.groupId }
        : {}),
    },
  });
  return normalizePaginatedResponse(data.data, perPage);
}

export const getDocContentsApi = () =>
  fetchAllPaginatedPages(
    (page) => getDocContentsPageApi({ page, perPage: 100 }),
    100
  );
export const getDocContentApi = (id: number) =>
  getData<DocContent>(`/admin/docs/contents/${id}`);
export const createDocContentApi = (payload: DocContentPayload) =>
  postData<DocContent, DocContentPayload>("/admin/docs/contents/create", payload);
export const updateDocContentApi = ({
  id,
  ...payload
}: DocContentPayload & { id: number }) =>
  putData<DocContent, DocContentPayload>(
    `/admin/docs/contents/${id}/update`,
    payload
  );
export const deleteDocContentApi = (id: number) =>
  deleteData(`/admin/docs/contents/${id}/delete`);

export const getApiReferencesApi = () =>
  getData<ApiReference[]>("/admin/docs/api-references");
export const createApiReferenceApi = (payload: ApiReferencePayload) =>
  postData<ApiReference, ApiReferencePayload>(
    "/admin/docs/api-references/create",
    payload
  );
export const updateApiReferenceApi = ({
  id,
  ...payload
}: ApiReferencePayload & { id: number }) =>
  putData<ApiReference, ApiReferencePayload>(
    `/admin/docs/api-references/${id}/update`,
    payload
  );
export const deleteApiReferenceApi = (id: number) =>
  deleteData(`/admin/docs/api-references/${id}/delete`);

export const getCodeExamplesApi = () =>
  getData<CodeExample[]>("/admin/docs/code-examples");
export const createCodeExampleApi = (payload: CodeExamplePayload) =>
  postData<CodeExample, CodeExamplePayload>(
    "/admin/docs/code-examples/create",
    payload
  );
export const updateCodeExampleApi = ({
  id,
  ...payload
}: CodeExamplePayload & { id: number }) =>
  putData<CodeExample, CodeExamplePayload>(
    `/admin/docs/code-examples/${id}/update`,
    payload
  );
export const deleteCodeExampleApi = (id: number) =>
  deleteData(`/admin/docs/code-examples/${id}/delete`);

export async function uploadDocMediaApi(
  file: File,
  options?: { width?: number | null; height?: number | null }
): Promise<{ path: string; url: string }> {
  const formData = new FormData();
  formData.append("image", file);
  appendOptionalImageDimensions(formData, {
    width: options?.width,
    height: options?.height,
  });
  const { data } = await apiClient.post<
    ApiResponse<{ path: string; url: string }>
  >("/admin/docs/media/upload", formData, {
    headers: { "Content-Type": undefined },
  });
  return data.data;
}
