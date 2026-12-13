export type JobWorkMode = "remote" | "hybrid" | "onsite";
export type JobEmploymentType =
  | "full_time"
  | "part_time"
  | "contract"
  | "internship"
  | "freelance";
export type JobStatus = "draft" | "published" | "closed";

export interface JobCategory {
  id: number;
  parent_id: number | null;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
  jobs_count?: number;
  parent?: Pick<JobCategory, "id" | "name" | "slug"> | null;
  children?: JobCategory[];
  created_at: string;
  updated_at: string;
}

export interface JobCategoryPayload {
  parent_id: number | null;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface Job {
  id: number;
  job_category_id: number;
  created_by: number | null;
  title: string;
  slug: string;
  company_name: string;
  location: string;
  work_mode: JobWorkMode;
  employment_type: JobEmploymentType;
  experience_level: string | null;
  salary_range: string | null;
  summary: string;
  description: string | null;
  external_url: string | null;
  application_email: string | null;
  is_featured: boolean;
  sort_order: number;
  status: JobStatus;
  application_deadline: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  category?: Pick<JobCategory, "id" | "name" | "slug"> | null;
  creator?: { id?: number; name?: string; email?: string } | null;
}

export interface JobPayload {
  job_category_id: number;
  title: string;
  slug: string;
  company_name: string;
  location: string;
  work_mode: JobWorkMode;
  employment_type: JobEmploymentType;
  experience_level: string | null;
  salary_range: string | null;
  summary: string;
  description: string | null;
  external_url: string | null;
  application_email: string | null;
  is_featured: boolean;
  sort_order: number;
  status: JobStatus;
  application_deadline: string | null;
}
