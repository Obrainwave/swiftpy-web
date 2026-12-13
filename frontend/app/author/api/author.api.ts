import apiClient from "@/app/api/interceptor";
import { normalizePaginatedResponse, type PaginatedResponse } from "@/lib/api/pagination";
import { appendOptionalImageDimensions } from "@/lib/form/image-dimensions";
import type {
  AuthorAnalytics,
  AuthorBlogPost,
  AuthorDashboardOverview,
  AuthorEarningsOverview,
  AuthorFollowerItem,
  AuthorNotification,
  AuthorPostPublishPayload,
  AuthorPostStatusPayload,
  AuthorProfile,
  AuthorProfileUpdatePayload,
  AuthorSettingsPayload,
  AuthorSubscribersOverview,
  BlogCategory,
  BlogPostPayload,
  BlogTag,
  SubscriptionSettingsInfo,
} from "../types/author-dashboard.type";

interface ApiResponse<T> {
  status: boolean;
  message?: string;
  data: T;
}

function buildAuthorPostBody(payload: BlogPostPayload): FormData | Record<string, unknown> {
  const {
    thumbnailFile,
    imageFile,
    thumbnailWidth,
    thumbnailHeight,
    imageWidth,
    imageHeight,
    ...rest
  } = payload;
  const fields: Record<string, unknown> = { ...rest };
  delete fields.author_id;
  if (!thumbnailFile && !imageFile) return fields;

  const body = new FormData();
  body.append("title", payload.title);
  if (payload.subtitle !== undefined && payload.subtitle !== null) {
    body.append("subtitle", payload.subtitle);
  }
  body.append("slug", payload.slug);
  if (payload.blog_category_id !== null && payload.blog_category_id !== undefined) {
    body.append("blog_category_id", String(payload.blog_category_id));
  }
  body.append("excerpt", payload.excerpt ?? "");
  body.append("content", payload.content ?? "");
  body.append("sort_order", String(payload.sort_order ?? 0));
  body.append("status", payload.status);
  if (payload.visibility) {
    body.append("visibility", payload.visibility);
  }
  if (payload.comment_policy) {
    body.append("comment_policy", payload.comment_policy);
  }
  if (payload.scheduled_at) {
    body.append("scheduled_at", payload.scheduled_at);
  }
  body.append("tag_ids", JSON.stringify(payload.tag_ids ?? []));
  if (payload.canonical_url) body.append("canonical_url", payload.canonical_url);
  if (payload.meta_title) body.append("meta_title", payload.meta_title);
  if (payload.meta_description) {
    body.append("meta_description", payload.meta_description);
  }
  if (thumbnailFile) {
    body.append("thumbnail", thumbnailFile);
    appendOptionalImageDimensions(
      body,
      { width: thumbnailWidth, height: thumbnailHeight },
      "thumbnail",
    );
  }
  if (imageFile) {
    body.append("image", imageFile);
    appendOptionalImageDimensions(
      body,
      { width: imageWidth, height: imageHeight },
      "image",
    );
  }
  return body;
}

const multipart = (body: FormData | Record<string, unknown>) =>
  body instanceof FormData
    ? { headers: { "Content-Type": undefined } }
    : undefined;

export async function getAuthorDashboardApi(
  params: {
    page?: number;
    perPage?: number;
    search?: string;
    status?: string;
    sort?: string;
  } = {},
): Promise<AuthorDashboardOverview> {
  const perPage = params.perPage ?? 10;
  const search = params.search?.trim();
  const { data } = await apiClient.get<ApiResponse<AuthorDashboardOverview>>(
    "/author/dashboard",
    {
      params: {
        page: params.page ?? 1,
        per_page: perPage,
        ...(search ? { search } : {}),
        ...(params.status && params.status !== "all"
          ? { status: params.status }
          : {}),
        ...(params.sort ? { sort: params.sort } : {}),
      },
    },
  );
  return {
    ...data.data,
    posts: normalizePaginatedResponse(data.data.posts, perPage),
  };
}

export async function getAuthorPostApi(id: number): Promise<AuthorBlogPost> {
  const { data } = await apiClient.get<ApiResponse<AuthorBlogPost>>(
    `/author/posts/${id}`,
  );
  return data.data;
}

export async function createAuthorPostApi(
  payload: BlogPostPayload,
): Promise<AuthorBlogPost> {
  const body = buildAuthorPostBody(payload);
  const { data } = await apiClient.post<ApiResponse<AuthorBlogPost>>(
    "/author/posts",
    body,
    multipart(body),
  );
  return data.data;
}

export async function updateAuthorPostApi({
  id,
  ...payload
}: BlogPostPayload & { id: number }): Promise<AuthorBlogPost> {
  const body = buildAuthorPostBody(payload);
  const { data } = await apiClient.put<ApiResponse<AuthorBlogPost>>(
    `/author/posts/${id}`,
    body,
    multipart(body),
  );
  return data.data;
}

export async function updateAuthorPostStatusApi({
  id,
  status,
  scheduled_at = null,
}: AuthorPostStatusPayload & { id: number }): Promise<AuthorBlogPost> {
  const { data } = await apiClient.patch<ApiResponse<AuthorBlogPost>>(
    `/author/posts/${id}/status`,
    { status, scheduled_at },
  );
  return data.data;
}

export async function publishAuthorPostApi({
  id,
  ...payload
}: AuthorPostPublishPayload & { id: number }): Promise<AuthorBlogPost> {
  const { data } = await apiClient.post<ApiResponse<AuthorBlogPost>>(
    `/author/posts/${id}/publish`,
    payload,
  );
  return data.data;
}

export async function enableAuthorPaidSubscriptionsApi(): Promise<{
  author: AuthorProfile;
  settings: SubscriptionSettingsInfo;
}> {
  const { data } = await apiClient.post<
    ApiResponse<{ author: AuthorProfile; settings: SubscriptionSettingsInfo }>
  >("/author/monetization/enable-paid");
  return data.data;
}

export async function getAuthorSubscribersApi(
  params: { tier?: string; status?: string; page?: number; perPage?: number } = {},
): Promise<AuthorSubscribersOverview> {
  const perPage = params.perPage ?? 20;
  const { data } = await apiClient.get<ApiResponse<AuthorSubscribersOverview>>(
    "/author/subscribers",
    {
      params: {
        page: params.page ?? 1,
        per_page: perPage,
        ...(params.tier && params.tier !== "all" ? { tier: params.tier } : {}),
        ...(params.status && params.status !== "all"
          ? { status: params.status }
          : {}),
      },
    },
  );
  return {
    ...data.data,
    subscribers: normalizePaginatedResponse(data.data.subscribers, perPage),
  };
}

export async function getAuthorEarningsApi(
  params: { page?: number; perPage?: number } = {},
): Promise<AuthorEarningsOverview> {
  const perPage = params.perPage ?? 20;
  const { data } = await apiClient.get<ApiResponse<AuthorEarningsOverview>>(
    "/author/earnings",
    {
      params: {
        page: params.page ?? 1,
        per_page: perPage,
      },
    },
  );
  return {
    ...data.data,
    transactions: normalizePaginatedResponse(data.data.transactions, perPage),
  };
}

export async function deleteAuthorPostApi(id: number): Promise<boolean> {
  const { data } = await apiClient.delete<ApiResponse<boolean>>(
    `/author/posts/${id}`,
  );
  return data.data;
}

export async function getAuthorCategoriesApi(): Promise<BlogCategory[]> {
  const { data } = await apiClient.get<ApiResponse<BlogCategory[]>>(
    "/author/categories",
  );
  return data.data;
}

export async function getAuthorTagsApi(
  search = "",
  limit = 50,
): Promise<BlogTag[]> {
  const cleanSearch = search.trim();
  const { data } = await apiClient.get<ApiResponse<BlogTag[]>>("/author/tags", {
    params: {
      limit,
      ...(cleanSearch ? { search: cleanSearch } : {}),
    },
  });
  return data.data;
}

export async function createAuthorTagApi(payload: {
  name: string;
  slug: string;
}): Promise<BlogTag> {
  const { data } = await apiClient.post<ApiResponse<BlogTag>>(
    "/author/tags/create",
    payload,
  );
  return data.data;
}

export async function uploadAuthorMediaApi(
  file: File,
  dimensions?: { width?: number | null; height?: number | null },
): Promise<{ url: string; path: string }> {
  const body = new FormData();
  body.append("image", file);
  appendOptionalImageDimensions(body, dimensions ?? {});
  const { data } = await apiClient.post<
    ApiResponse<{ url: string; path: string }>
  >("/author/media/upload", body, {
    headers: { "Content-Type": undefined },
  });
  return data.data;
}

export async function getAuthorAnalyticsApi(days = 30): Promise<AuthorAnalytics> {
  const { data } = await apiClient.get<ApiResponse<AuthorAnalytics>>(
    "/author/analytics",
    { params: { days } },
  );
  return data.data;
}

export async function getAuthorFollowersPageApi(
  params: { page?: number; perPage?: number } = {},
): Promise<PaginatedResponse<AuthorFollowerItem>> {
  const perPage = params.perPage ?? 20;
  const { data } = await apiClient.get<
    ApiResponse<PaginatedResponse<AuthorFollowerItem> | AuthorFollowerItem[]>
  >("/author/followers", {
    params: { page: params.page ?? 1, per_page: perPage },
  });
  return normalizePaginatedResponse(data.data, perPage);
}

export async function getAuthorNotificationsApi(
  limit = 10,
): Promise<AuthorNotification[]> {
  const { data } = await apiClient.get<ApiResponse<AuthorNotification[]>>(
    "/author/notifications",
    { params: { limit } },
  );
  return data.data;
}

export async function getAuthorProfileApi(): Promise<AuthorProfile> {
  const { data } = await apiClient.get<ApiResponse<AuthorProfile>>(
    "/author/profile",
  );
  return data.data;
}

const PROFILE_TEXT_FIELDS = [
  "name",
  "display_name",
  "specialty",
  "bio",
  "github_url",
  "linkedin_url",
  "twitter_url",
  "website_url",
  "youtube_url",
  "facebook_url",
] as const;

export async function updateAuthorProfileApi(
  payload: AuthorProfileUpdatePayload,
): Promise<AuthorProfile> {
  const { displayPictureFile, width, height, ...fields } = payload;
  let body: FormData | Record<string, unknown> = fields;
  if (displayPictureFile) {
    const form = new FormData();
    for (const key of PROFILE_TEXT_FIELDS) {
      const val = fields[key];
      if (val) form.append(key, val);
    }
    form.append("display_picture", displayPictureFile);
    appendOptionalImageDimensions(form, { width, height }, "display_picture");
    body = form;
  }

  const { data } = await apiClient.put<ApiResponse<AuthorProfile>>(
    "/author/profile",
    body,
    multipart(body),
  );
  return data.data;
}

export async function updateAuthorSettingsApi(
  payload: AuthorSettingsPayload,
): Promise<AuthorSettingsPayload> {
  const { data } = await apiClient.put<ApiResponse<AuthorSettingsPayload>>(
    "/author/settings",
    payload,
  );
  return data.data;
}
