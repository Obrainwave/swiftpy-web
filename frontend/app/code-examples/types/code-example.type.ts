export interface PublicCodeExample {
  id: number;
  doc_id: number | null;
  title: string;
  slug: string;
  icon: string | null;
  code: string;
  content: string | null;
  github_url: string | null;
}

export interface CodeExamplesApiResponse<T> {
  status: boolean;
  message: string;
  data: T;
}
