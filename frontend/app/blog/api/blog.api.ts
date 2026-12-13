import apiClient from "@/app/api/interceptor";
import {
  fetchAllPaginatedPages,
  normalizePaginatedResponse,
  type PaginatedResponse,
} from "@/lib/api/pagination";
import type { BlogPost, BlogPostTag } from "../data/posts";
import type {
  BlogApiResponse,
  BlogCategory,
  PaginatedBlogCategories,
  PaginatedPosts,
  PublicBlogCommentDto,
  PublicPostDto,
  PublicViewerSubscriptionDto,
} from "../types/blog.type";

function normalizePostTags(raw: PublicPostDto["tags"]): {
  tagNames: string[];
  tagItems: BlogPostTag[];
} {
  if (Array.isArray(raw)) {
    const tagItems = raw
      .filter((item) => item && typeof item.name === "string")
      .map((item) => ({
        id: item.id,
        name: item.name,
        slug: item.slug,
      }));
    return {
      tagNames: tagItems.map((item) => item.name),
      tagItems,
    };
  }
  if (typeof raw === "string") {
    const tagNames = raw
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    return { tagNames, tagItems: [] };
  }
  return { tagNames: [], tagItems: [] };
}

function toPost(dto: PublicPostDto): BlogPost {
  const { tagNames, tagItems } = normalizePostTags(dto.tags);
  return {
    id: dto.id,
    slug: dto.slug,
    title: dto.title,
    subtitle: dto.subtitle ?? null,
    excerpt: dto.excerpt,
    category: dto.category.name,
    categorySlug: dto.category.slug,
    tags: tagNames,
    tagItems,
    readingTime: dto.read_time ?? "",
    coverStyle: "routing",
    content: dto.content ?? "",
    author: {
      id: dto.author?.id ?? dto.author_id,
      name: dto.author?.display_name || dto.author?.name || "Unknown author",
      title: dto.author?.specialty ?? undefined,
      about: dto.author?.bio ?? undefined,
      image: dto.author?.display_picture ?? null,
      isVerified: Boolean(dto.author?.is_verified),
      socials: {
        github: dto.author?.github_url,
        linkedin: dto.author?.linkedin_url,
        twitter: dto.author?.twitter_url,
        website: dto.author?.website_url,
      },
    },
    thumbnail: dto.thumbnail,
    image: dto.image,
    publishedAt: dto.published_at ?? null,
    createdAt: dto.created_at,
    likesCount: dto.likes_count ?? 0,
    bookmarksCount: dto.bookmarks_count ?? 0,
    commentsCount: dto.comments_count ?? 0,
    visibility: dto.visibility ?? "everyone",
    commentPolicy: dto.comment_policy ?? "everyone",
    isLocked: Boolean(dto.is_locked),
    requiredTier: dto.required_tier ?? null,
    canComment: Boolean(dto.can_comment),
    comments: Array.isArray(dto.comments) ? dto.comments : [],
    viewerSubscription: dto.viewer_subscription ?? null,
    subscriptionOffer: dto.subscription_offer ?? null,
  };
}

export async function getPublicBlogCategoriesPage(
  params: { page?: number; perPage?: number } = {},
  signal?: AbortSignal
): Promise<PaginatedBlogCategories> {
  const perPage = params.perPage ?? 50;
  const { data } = await apiClient.get<
    BlogApiResponse<PaginatedBlogCategories | BlogCategory[]>
  >("/api/blog/categories", {
    params: {
      page: params.page ?? 1,
      per_page: perPage,
    },
    signal,
  });
  if (!data.status || !data.data) throw new Error("Invalid blog categories response.");
  const normalized = normalizePaginatedResponse(data.data, perPage);
  if (!Array.isArray(normalized.data)) {
    throw new Error("Invalid blog categories response.");
  }
  return normalized;
}

export async function getPublicBlogCategories(
  signal?: AbortSignal
): Promise<BlogCategory[]> {
  return fetchAllPaginatedPages(
    (page) => getPublicBlogCategoriesPage({ page, perPage: 50 }, signal),
    50
  );
}

export async function getTopPublicBlogCategories(
  limit = 5,
  signal?: AbortSignal
): Promise<BlogCategory[]> {
  const { data } = await apiClient.get<BlogApiResponse<BlogCategory[]>>(
    "/api/blog/categories/top",
    {
      params: { limit },
      signal,
    }
  );
  if (!data.status || !Array.isArray(data.data)) {
    throw new Error("Invalid top blog categories response.");
  }
  return data.data;
}

export async function getPublicBlogPostsPage(
  filters: { search?: string; category?: string; page?: number; perPage?: number } = {},
  signal?: AbortSignal
): Promise<PaginatedResponse<BlogPost>> {
  const perPage = filters.perPage ?? 50;
  const { data } = await apiClient.get<BlogApiResponse<PaginatedPosts | PublicPostDto[]>>(
    "/api/blog/posts",
    {
      params: {
        search: filters.search ?? "",
        category: filters.category ?? "",
        page: filters.page ?? 1,
        per_page: perPage,
      },
      signal,
    }
  );
  if (!data.status || !data.data) throw new Error("Invalid blog posts response.");
  const normalized = normalizePaginatedResponse(data.data, perPage);
  if (!Array.isArray(normalized.data)) {
    throw new Error("Invalid blog posts response.");
  }
  return {
    ...normalized,
    data: normalized.data.map(toPost),
  };
}

export async function getPublicBlogPosts(
  filters: { search?: string; category?: string } = {},
  signal?: AbortSignal
): Promise<BlogPost[]> {
  const result = await getPublicBlogPostsPage(filters, signal);
  return result.data;
}

export async function getPublicBlogPost(slug: string, signal?: AbortSignal): Promise<BlogPost> {
  const { data } = await apiClient.get<BlogApiResponse<PublicPostDto>>(
    `/api/blog/posts/${encodeURIComponent(slug)}`,
    { signal }
  );
  if (!data.status || !data.data || typeof data.data.content !== "string") {
    throw new Error("Invalid blog post response.");
  }
  return toPost(data.data);
}

export async function getRecentPublicBlogPosts(
  limit = 10,
  signal?: AbortSignal
): Promise<BlogPost[]> {
  const { data } = await apiClient.get<BlogApiResponse<PublicPostDto[]>>(
    "/api/blog/posts/recent",
    {
      params: { limit },
      signal,
    }
  );
  if (!data.status || !Array.isArray(data.data)) {
    throw new Error("Invalid recent blog posts response.");
  }
  return data.data.map(toPost);
}

export async function subscribeFreeAuthorApi(authorUserId: number): Promise<{
  subscription: PublicViewerSubscriptionDto;
  tier: "free" | "paid";
  is_subscribed: boolean;
}> {
  const { data } = await apiClient.post<
    BlogApiResponse<{
      subscription: PublicViewerSubscriptionDto;
      tier: "free" | "paid";
      is_subscribed: boolean;
    }>
  >(`/account/authors/${authorUserId}/subscribe/free`);
  return data.data;
}

export async function initializePaidSubscriptionApi(
  authorUserId: number,
  returnTo?: string
): Promise<{
  authorization_url: string;
  access_code: string;
  reference: string;
  monthly_price_minor: number;
  currency: string;
}> {
  const { data } = await apiClient.post<
    BlogApiResponse<{
      authorization_url: string;
      access_code: string;
      reference: string;
      monthly_price_minor: number;
      currency: string;
    }>
  >(`/account/authors/${authorUserId}/subscribe/paid/initialize`, {
    ...(returnTo ? { return_to: returnTo } : {}),
  });
  return data.data;
}

export async function verifyPaidSubscriptionApi(reference: string): Promise<{
  verified: boolean;
  subscription: PublicViewerSubscriptionDto;
  transaction: {
    paystack_reference: string;
    gross_amount_minor: number;
    currency: string;
    paid_at?: string | null;
  };
}> {
  const { data } = await apiClient.get<
    BlogApiResponse<{
      verified: boolean;
      subscription: PublicViewerSubscriptionDto;
      transaction: {
        paystack_reference: string;
        gross_amount_minor: number;
        currency: string;
        paid_at?: string | null;
      };
    }>
  >("/account/subscriptions/verify", {
    params: { reference },
  });
  return data.data;
}

export async function cancelReaderSubscriptionApi(
  subscriptionId: number
): Promise<PublicViewerSubscriptionDto> {
  const { data } = await apiClient.post<
    BlogApiResponse<PublicViewerSubscriptionDto>
  >(`/account/subscriptions/${subscriptionId}/cancel`);
  return data.data;
}

export async function submitBlogCommentApi(
  slug: string,
  comment: string
): Promise<PublicBlogCommentDto> {
  const { data } = await apiClient.post<BlogApiResponse<PublicBlogCommentDto>>(
    `/account/blog/posts/${encodeURIComponent(slug)}/comments`,
    { comment }
  );
  return data.data;
}