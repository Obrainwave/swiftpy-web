import type { PaginatedResponse } from "@/lib/api/pagination";
import type {
  BlogCategory,
  BlogPost,
  BlogPostPayload,
  BlogPostStatus,
  BlogTag,
  PostCommentPolicy,
  PostVisibility,
} from "@/app/admin/blog/types/blog.type";

export interface AuthorProfile {
  id: number;
  user_id: number;
  name: string;
  display_name: string;
  specialty: string;
  bio: string;
  display_picture: string | null;
  is_verified: boolean;
  notify_comments: boolean;
  notify_followers: boolean;
  free_subscriptions_enabled?: boolean;
  paid_subscriptions_enabled?: boolean;
  paid_enabled_at?: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  twitter_url: string | null;
  website_url: string | null;
  youtube_url: string | null;
  facebook_url: string | null;
  email?: string | null;
  username?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AuthorProfileUpdatePayload {
  name: string;
  display_name: string;
  specialty: string;
  bio: string;
  displayPictureFile?: File | null;
  width?: number | null;
  height?: number | null;
  github_url: string | null;
  linkedin_url: string | null;
  twitter_url: string | null;
  website_url: string | null;
  youtube_url: string | null;
  facebook_url: string | null;
}

export interface AuthorSettingsPayload {
  notify_comments: boolean;
  notify_followers: boolean;
}

export interface AuthorDashboardStats {
  total_posts: number;
  total_reads: number;
  total_likes: number;
  total_bookmarks: number;
  total_comments: number;
  followers_count: number;
  post_views?: number;
  paid_subscribers_count?: number;
  free_subscribers_count?: number;
  active_subscribers_count?: number;
  author_net_minor?: number;
  currency?: string;
}

export interface AuthorPostCounts {
  all: number;
  published: number;
  draft: number;
  scheduled: number;
  archived: number;
}

export type AuthorSortOption = "newest" | "oldest" | "popular";

export interface AuthorBlogPost extends BlogPost {
  comments_count?: number;
  likes_count?: number;
  bookmarks_count?: number;
}

export interface AuthorDashboardOverview {
  author: AuthorProfile;
  stats: AuthorDashboardStats;
  counts: AuthorPostCounts;
  posts: PaginatedResponse<AuthorBlogPost>;
}

export interface AuthorAnalyticsPoint {
  date: string;
  views: number;
}

export interface AuthorAnalyticsBreakdownItem {
  label: string;
  count: number;
}

export interface AuthorAnalytics {
  days: number;
  stats: AuthorDashboardStats;
  daily_reads: AuthorAnalyticsPoint[];
  top_posts: AuthorBlogPost[];
  devices: AuthorAnalyticsBreakdownItem[];
  browsers: AuthorAnalyticsBreakdownItem[];
  referrers: AuthorAnalyticsBreakdownItem[];
}

export interface AuthorFollowerItem {
  id: number;
  author_id: number;
  user_id: number;
  created_at: string;
  follower?: {
    id?: number;
    name?: string;
    email?: string;
    username?: string;
  } | null;
}

export interface AuthorNotification {
  id: string;
  type: "comment" | "follower";
  title: string;
  message: string;
  created_at: string;
  href: string;
}

export interface AuthorPostStatusPayload {
  status: BlogPostStatus;
  scheduled_at?: string | null;
}

export interface AuthorPostPublishPayload {
  visibility: PostVisibility;
  comment_policy: PostCommentPolicy;
  schedule_for_later?: boolean;
  scheduled_at?: string | null;
  send_email?: boolean;
  blog_category_id?: number | null;
  excerpt?: string | null;
  subtitle?: string | null;
}

export interface SubscriptionSettingsInfo {
  id?: number;
  monthly_price_minor: number;
  currency: string;
  platform_commission_percent: number;
  author_commission_percent: number;
  paystack_plan_code?: string | null;
  is_paid_subscriptions_active: boolean;
  paystack_configured?: boolean;
}

export interface AuthorSubscriberItem {
  id: number;
  author_id: number;
  user_id: number;
  tier: "free" | "paid";
  status: "pending" | "active" | "past_due" | "cancelled" | "expired";
  price_minor: number;
  currency: string;
  started_at?: string | null;
  current_period_start?: string | null;
  current_period_end?: string | null;
  cancelled_at?: string | null;
  created_at?: string | null;
  subscriber?: {
    id?: number;
    name?: string;
    email?: string;
    username?: string;
  } | null;
}

export interface AuthorSubscriptionTransaction {
  id: number;
  subscription_id: number;
  author_id: number;
  user_id: number;
  paystack_reference: string;
  currency: string;
  gross_amount_minor: number;
  platform_fee_minor: number;
  author_net_minor: number;
  platform_commission_percent: number;
  author_commission_percent: number;
  status: "pending" | "success" | "failed";
  paid_at?: string | null;
  created_at?: string | null;
  subscriber?: {
    id?: number;
    name?: string;
    email?: string;
    username?: string;
  } | null;
}

export interface AuthorEarningsSummary {
  active_subscribers_count: number;
  free_subscribers_count: number;
  paid_subscribers_count: number;
  gross_revenue_minor: number;
  platform_fee_minor: number;
  author_net_minor: number;
  successful_transactions_count: number;
}

export interface AuthorSubscribersOverview {
  author: Pick<
    AuthorProfile,
    "id" | "user_id" | "free_subscriptions_enabled" | "paid_subscriptions_enabled" | "paid_enabled_at"
  >;
  settings: SubscriptionSettingsInfo;
  summary: AuthorEarningsSummary;
  subscribers: PaginatedResponse<AuthorSubscriberItem>;
}

export interface AuthorEarningsOverview {
  author: Pick<
    AuthorProfile,
    "id" | "user_id" | "free_subscriptions_enabled" | "paid_subscriptions_enabled" | "paid_enabled_at"
  >;
  settings: SubscriptionSettingsInfo;
  summary: AuthorEarningsSummary;
  transactions: PaginatedResponse<AuthorSubscriptionTransaction>;
}

export type {
  BlogCategory,
  BlogPostPayload,
  BlogPostStatus,
  BlogTag,
  PostCommentPolicy,
  PostVisibility,
};
