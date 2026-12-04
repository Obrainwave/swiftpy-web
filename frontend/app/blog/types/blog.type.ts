export interface BlogCategory {
  id: number;
  name: string;
  slug: string;
  image: string | null;
}

export interface PublicPostDto {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  read_time: string | null;
  thumbnail: string | null;
  image: string | null;
  tags: string | null;
  created_at: string;
  category: BlogCategory;
  author: { name: string | null };
  content?: string;
}

export interface BlogApiResponse<T> {
  status: boolean;
  data: T;
}

export interface PaginatedPosts {
  data: PublicPostDto[];
}