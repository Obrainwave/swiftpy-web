export interface Author {
  id: number;
  user_id: number;
  name: string;
  display_name: string;
  specialty: string;
  bio: string;
  display_picture: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  twitter_url: string | null;
  website_url: string | null;
  youtube_url: string | null;
  facebook_url: string | null;
  is_verified?: boolean;
  created_at: string;
  updated_at: string;
  user?: { id?: number; name?: string; email?: string } | null;
}

export interface AuthorCreatePayload extends AuthorPayload {
  email: string;
  username: string | null;
  password: string | null;
}

export interface CreatedAuthor extends Author {
  email: string;
  username: string;
  temporary_password: string;
}

export interface AuthorPayload {
  name: string;
  display_name: string;
  specialty: string;
  bio: string;
  displayPictureFile: File | null;
  width?: number | null;
  height?: number | null;
  github_url: string | null;
  linkedin_url: string | null;
  twitter_url: string | null;
  website_url: string | null;
  youtube_url: string | null;
  facebook_url: string | null;
  is_verified?: boolean;
}