import type { PaginatedResponse } from "@/lib/api/pagination";

export interface PublicBlogTagDto {
  id: number;
  name: string;
  slug: string;
}

export interface BlogCategory {
  id: number;
  name: string;
  slug: string;
  parent_id?: number | null;
  sort_order?: number;
  image: string | null;
  posts_count?: number;
}

export type PostVisibility = "everyone" | "subscribers" | "paid_subscribers";
export type PostCommentPolicy = "everyone" | "subscribers" | "none";

export interface PublicBlogCommentDto {
  id: number;
  blog_post_id: number;
  user_id: number;
  comment: string;
  status: boolean;
  created_at: string;
  user?: {
    id?: number;
    name?: string | null;
    username?: string | null;
  } | null;
}

export interface PublicViewerSubscriptionDto {
  id: number;
  author_id: number;
  user_id: number;
  tier: "free" | "paid";
  status: string;
  price_minor?: number;
  currency?: string;
  current_period_end?: string | null;
  cancelled_at?: string | null;
  author?: {
    id?: number;
    user_id?: number;
    name?: string | null;
    display_name?: string | null;
  } | null;
}

export interface PublicSubscriptionOfferDto {
  monthly_price_minor: number;
  currency: string;
  author_commission_percent: number;
  platform_commission_percent: number;
  is_paid_subscriptions_active: boolean;
  free_subscriptions_enabled: boolean;
  paid_subscriptions_enabled: boolean;
}

export interface PublicPostDto {
  id: number;
  author_id?: number;
  slug: string;
  title: string;
  subtitle?: string | null;
  excerpt: string;
  read_time: string | null;
  thumbnail: string | null;
  image: string | null;
  tags: PublicBlogTagDto[] | string | null;
  visibility?: PostVisibility;
  comment_policy?: PostCommentPolicy;
  is_locked?: boolean;
  required_tier?: "free" | "paid" | null;
  can_comment?: boolean;
  comments?: PublicBlogCommentDto[];
  viewer_subscription?: PublicViewerSubscriptionDto | null;
  subscription_offer?: PublicSubscriptionOfferDto | null;
  published_at?: string | null;
  created_at: string;
  likes_count?: number;
  bookmarks_count?: number;
  comments_count?: number;
  liked_by_me?: boolean;
  bookmarked_by_me?: boolean;
  following_author?: boolean;
  category: BlogCategory;
  author: {
    id?: number | null;
    name: string | null;
    display_name?: string | null;
    display_picture?: string | null;
    specialty?: string | null;
    bio?: string | null;
    is_verified?: boolean;
    github_url?: string | null;
    linkedin_url?: string | null;
    twitter_url?: string | null;
    website_url?: string | null;
  };
  content?: string;
}

export interface BlogApiResponse<T> {
  status: boolean;
  data: T;
}

export type PaginatedPosts = PaginatedResponse<PublicPostDto>;
export type PaginatedBlogCategories = PaginatedResponse<BlogCategory>;