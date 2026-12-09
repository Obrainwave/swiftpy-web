export type BlogPostStatus = "draft" | "published" | "archived";

export interface BlogCategory {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  parent_id: number | null;
  sort_order: number;
  image: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  parent?: BlogCategory | null;
  children?: BlogCategory[];
}

export interface BlogCategoryPayload {
  name: string;
  slug: string;
  description: string | null;
  parent_id: number | null;
  sort_order: number;
  is_active: boolean;
  imageFile: File | null;
  width?: number | null;
  height?: number | null;
}

export interface BlogPost {
  id: number;
  title: string;
  slug: string;
  blog_category_id: number;
  author_id: number;
  excerpt: string;
  content: string;
  sort_order: number;
  views: number | null;
  tags: string | null;
  canonical_url: string | null;
  meta_title: string | null;
  meta_description: string | null;
  thumbnail: string | null;
  image: string | null;
  status: BlogPostStatus;
  created_at: string;
  updated_at: string;
  author?: { id?: number; name?: string; email?: string } | null;
  category?: BlogCategory | null;
  comments?: BlogComment[];
}

export interface BlogPostView {
  id: number;
  blog_post_id: number;
  user_id: number | null;
  ip_address: string | null;
  user_agent: string | null;
  session_id: string | null;
  referrer: string | null;
  location: string | null;
  device: string | null;
  browser: string | null;
  os: string | null;
  created_at: string;
  updated_at: string;
  user?: { id?: number; name?: string; email?: string } | null;
}

export interface BlogAuthorOption {
  id: number;
  user_id: number;
  name: string;
  display_name: string;
}

export interface BlogPostPayload {
  title: string;
  slug: string;
  blog_category_id: number;
  author_id: number | null;
  excerpt: string;
  content: string;
  sort_order: number;
  tags: string | null;
  canonical_url: string | null;
  meta_title: string | null;
  meta_description: string | null;
  thumbnail: string | null;
  image: string | null;
  thumbnailFile: File | null;
  imageFile: File | null;
  thumbnailWidth?: number | null;
  thumbnailHeight?: number | null;
  imageWidth?: number | null;
  imageHeight?: number | null;
  status: BlogPostStatus;
}

export interface BlogComment {
  id: number;
  blog_post_id: number;
  user_id: number;
  comment: string;
  status: boolean;
  created_at: string;
  updated_at: string;
  blog_post?: { id?: number; title?: string } | null;
  user?: {
    id?: number;
    name?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  } | null;
}

export interface BlogCommentPayload {
  blog_post_id: number;
  user_id: number;
  comment: string;
  status: boolean;
}
