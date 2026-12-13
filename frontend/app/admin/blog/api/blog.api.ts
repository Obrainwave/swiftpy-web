import apiClient from "@/app/api/interceptor";
import {
  fetchAllPaginatedPages,
  normalizePaginatedResponse,
  type PaginatedResponse,
} from "@/lib/api/pagination";
import { appendOptionalImageDimensions } from "@/lib/form/image-dimensions";
import type {
  BlogAuthorOption,
  BlogCategory,
  BlogCategoryPayload,
  BlogComment,
  BlogCommentPayload,
  BlogPost,
  BlogPostPayload,
  BlogPostView,
  BlogTag,
  BlogTagPayload,
} from "../types/blog.type";

interface ApiResponse<T> {
  data: T;
}

async function getData<T>(path: string): Promise<T> {
  const { data } = await apiClient.get<ApiResponse<T>>(path);
  return data.data;
}

async function deleteData(path: string): Promise<boolean> {
  const { data } = await apiClient.delete<ApiResponse<boolean>>(path);
  return data.data;
}

function buildCategoryBody(
  payload: BlogCategoryPayload
): FormData | Omit<BlogCategoryPayload, "imageFile" | "width" | "height"> {
  const { imageFile, width, height, ...fields } = payload;
  if (!imageFile) return fields;

  const body = new FormData();
  body.append("name", fields.name);
  body.append("slug", fields.slug);
  body.append("sort_order", String(fields.sort_order));
  body.append("is_active", String(fields.is_active));
  if (fields.parent_id !== null) {
    body.append("parent_id", String(fields.parent_id));
  }
  if (fields.description) body.append("description", fields.description);
  body.append("image", imageFile);
  appendOptionalImageDimensions(body, { width, height });
  return body;
}

export async function createBlogCategoryApi(
  payload: BlogCategoryPayload
): Promise<BlogCategory> {
  const body = buildCategoryBody(payload);
  const { data } = await apiClient.post<ApiResponse<BlogCategory>>(
    "/admin/blog/categories/create",
    body,
    body instanceof FormData ? { headers: { "Content-Type": undefined } } : undefined
  );
  return data.data;
}

export async function updateBlogCategoryApi({
  id,
  ...payload
}: BlogCategoryPayload & { id: number }): Promise<BlogCategory> {
  const body = buildCategoryBody(payload);
  const { data } = await apiClient.put<ApiResponse<BlogCategory>>(
    `/admin/blog/categories/${id}/update`,
    body,
    body instanceof FormData ? { headers: { "Content-Type": undefined } } : undefined
  );
  return data.data;
}

export async function getBlogCategoriesPageApi(
  params: { page?: number; perPage?: number; search?: string } = {}
): Promise<PaginatedResponse<BlogCategory>> {
  const perPage = params.perPage ?? 20;
  const search = params.search?.trim();
  const { data } = await apiClient.get<
    ApiResponse<PaginatedResponse<BlogCategory> | BlogCategory[]>
  >("/admin/blog/categories", {
    params: {
      page: params.page ?? 1,
      per_page: perPage,
      ...(search ? { search } : {}),
    },
  });
  return normalizePaginatedResponse(data.data, perPage);
}

export const getBlogCategoriesApi = () =>
  fetchAllPaginatedPages(
    (page) => getBlogCategoriesPageApi({ page, perPage: 100 }),
    100
  );
export const getBlogAuthorsApi = () =>
  getData<BlogAuthorOption[]>("/admin/users/authors");
export const deleteBlogCategoryApi = (id: number) =>
  deleteData(`/admin/blog/categories/${id}/delete`);

export async function createBlogTagApi(
  payload: BlogTagPayload
): Promise<BlogTag> {
  const { data } = await apiClient.post<ApiResponse<BlogTag>>(
    "/admin/blog/tags/create",
    payload
  );
  return data.data;
}

export async function updateBlogTagApi({
  id,
  ...payload
}: BlogTagPayload & { id: number }): Promise<BlogTag> {
  const { data } = await apiClient.put<ApiResponse<BlogTag>>(
    `/admin/blog/tags/${id}/update`,
    payload
  );
  return data.data;
}

export async function getBlogTagsPageApi(
  params: { page?: number; perPage?: number; search?: string; isActive?: boolean } = {}
): Promise<PaginatedResponse<BlogTag>> {
  const perPage = params.perPage ?? 20;
  const search = params.search?.trim();
  const { data } = await apiClient.get<
    ApiResponse<PaginatedResponse<BlogTag> | BlogTag[]>
  >("/admin/blog/tags", {
    params: {
      page: params.page ?? 1,
      per_page: perPage,
      ...(search ? { search } : {}),
      ...(params.isActive !== undefined ? { is_active: params.isActive } : {}),
    },
  });
  return normalizePaginatedResponse(data.data, perPage);
}

export const getBlogTagsApi = () =>
  fetchAllPaginatedPages(
    (page) => getBlogTagsPageApi({ page, perPage: 100 }),
    100
  );
export const deleteBlogTagApi = (id: number) =>
  deleteData(`/admin/blog/tags/${id}/delete`);

function buildPostBody(
  payload: BlogPostPayload
):
  | FormData
  | Omit<
      BlogPostPayload,
      | "thumbnailFile"
      | "imageFile"
      | "thumbnailWidth"
      | "thumbnailHeight"
      | "imageWidth"
      | "imageHeight"
    > {
  const {
    thumbnailFile,
    imageFile,
    thumbnailWidth,
    thumbnailHeight,
    imageWidth,
    imageHeight,
    ...fields
  } = payload;
  if (!thumbnailFile && !imageFile) return fields;

  const body = new FormData();
  body.append("title", fields.title);
  body.append("slug", fields.slug);
  body.append("blog_category_id", String(fields.blog_category_id));
  if (fields.author_id) body.append("author_id", String(fields.author_id));
  body.append("excerpt", fields.excerpt);
  body.append("content", fields.content);
  body.append("sort_order", String(fields.sort_order));
  body.append("status", fields.status);
  if (fields.scheduled_at) {
    body.append("scheduled_at", fields.scheduled_at);
  }
  body.append("tag_ids", JSON.stringify(fields.tag_ids));
  if (fields.canonical_url) body.append("canonical_url", fields.canonical_url);
  if (fields.meta_title) body.append("meta_title", fields.meta_title);
  if (fields.meta_description) body.append("meta_description", fields.meta_description);
  if (thumbnailFile) {
    body.append("thumbnail", thumbnailFile);
    appendOptionalImageDimensions(
      body,
      { width: thumbnailWidth, height: thumbnailHeight },
      "thumbnail"
    );
  }
  if (imageFile) {
    body.append("image", imageFile);
    appendOptionalImageDimensions(
      body,
      { width: imageWidth, height: imageHeight },
      "image"
    );
  }
  return body;
}

export async function createBlogPostApi(
  payload: BlogPostPayload
): Promise<BlogPost> {
  const body = buildPostBody(payload);
  const { data } = await apiClient.post<ApiResponse<BlogPost>>(
    "/admin/blog/posts/create",
    body,
    body instanceof FormData ? { headers: { "Content-Type": undefined } } : undefined
  );
  return data.data;
}

export async function updateBlogPostApi({
  id,
  ...payload
}: BlogPostPayload & { id: number }): Promise<BlogPost> {
  const body = buildPostBody(payload);
  const { data } = await apiClient.put<ApiResponse<BlogPost>>(
    `/admin/blog/posts/${id}/update`,
    body,
    body instanceof FormData ? { headers: { "Content-Type": undefined } } : undefined
  );
  return data.data;
}

export async function getBlogPostsPageApi(
  params: {
    page?: number;
    perPage?: number;
    search?: string;
    status?: string;
    categoryId?: string;
  } = {}
): Promise<PaginatedResponse<BlogPost>> {
  const perPage = params.perPage ?? 20;
  const search = params.search?.trim();
  const { data } = await apiClient.get<
    ApiResponse<PaginatedResponse<BlogPost> | BlogPost[]>
  >("/admin/blog/posts", {
    params: {
      page: params.page ?? 1,
      per_page: perPage,
      ...(search ? { search } : {}),
      ...(params.status && params.status !== "all"
        ? { status: params.status }
        : {}),
      ...(params.categoryId && params.categoryId !== "all"
        ? { blog_category_id: params.categoryId }
        : {}),
    },
  });
  return normalizePaginatedResponse(data.data, perPage);
}

export const getBlogPostsApi = () =>
  fetchAllPaginatedPages(
    (page) => getBlogPostsPageApi({ page, perPage: 100 }),
    100
  );
export const getBlogPostApi = (id: number) =>
  getData<BlogPost>(`/admin/blog/posts/${id}`);
export const getBlogPostViewsApi = (id: number) =>
  getData<BlogPostView[]>(`/admin/blog/posts/${id}/views`);
export const deleteBlogPostApi = (id: number) =>
  deleteData(`/admin/blog/posts/${id}/delete`);

export const getBlogCommentsApi = () =>
  getData<BlogComment[]>("/admin/blog/comments");
export const updateBlogCommentApi = ({
  id,
  ...payload
}: BlogCommentPayload & { id: number }) =>
  apiClient
    .put<ApiResponse<BlogComment>>(`/admin/blog/comments/${id}/update`, payload)
    .then(({ data }) => data.data);
export const deleteBlogCommentApi = (id: number) =>
  deleteData(`/admin/blog/comments/${id}/delete`);
