export interface PublicJobCategory {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  jobs_count: number;
}

export interface PublicJob {
  id: number;
  job_category_id: number;
  title: string;
  slug: string;
  company_name: string;
  location: string;
  work_mode: string;
  employment_type: string;
  experience_level: string | null;
  salary_range: string | null;
  summary: string;
  description: string | null;
  external_url: string | null;
  application_email: string | null;
  is_featured: boolean;
  application_deadline: string | null;
  published_at: string | null;
  created_at: string;
  category: {
    id: number;
    name: string;
    slug: string;
  } | null;
}

export interface JobApiResponse<T> {
  status: boolean;
  message?: string;
  data: T;
}
