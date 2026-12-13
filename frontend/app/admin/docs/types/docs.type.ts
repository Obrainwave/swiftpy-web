export interface ApiResponse<T> {
  status: boolean;
  message: string;
  data: T;
}

export interface DocVersion {
  id: number;
  version: string;
  slug: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  groups?: DocGroup[];
}

export interface DocVersionPayload {
  version: string;
  slug: string | null;
  description: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface DocGroup {
  id: number;
  name: string;
  subtitle: string | null;
  slug: string;
  doc_version_id: number;
  parent_id: number | null;
  description: string | null;
  sort_order: number;
  icon: string | null;
  image: string | null;
  example_link: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  version?: DocVersion;
  docs?: DocContent[];
}

export interface DocGroupPayload {
  name: string;
  subtitle: string;
  slug: string | null;
  doc_version_id: number;
  parent_id: number | null;
  description: string | null;
  sort_order: number;
  icon: string | null;
  example_link: string | null;
  is_active: boolean;
  imageFile?: File | null;
  width?: number | null;
  height?: number | null;
}

export interface DocContent {
  id: number;
  title: string;
  slug: string;
  content: string;
  doc_version_id: number;
  doc_group_id: number;
  sort_order?: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  version?: DocVersion;
  group?: DocGroup;
}

export interface DocContentPayload {
  title: string;
  slug: string | null;
  content: string;
  doc_group_id: number;
  sort_order?: number;
  is_active: boolean;
}

export interface ApiReference {
  id: number;
  doc_id: number | null;
  author_id: number | null;
  name: string;
  slug: string;
  description: string | null;
  class_name: string;
  namespace: string | null;
  import_file: string;
  is_active: boolean;
  since_version: string | null;
  quick_example: string | null;
  constructor_signature: string | null;
  constructor_description: string | null;
  properties: string | null;
  methods: string | null;
  validation: string | null;
  examples: string | null;
  created_at: string;
  updated_at: string;
  doc?: DocContent | null;
}

export interface ApiReferencePayload {
  doc_id: number | null;
  name: string;
  slug: string;
  description: string | null;
  class_name: string;
  namespace: string | null;
  import_file: string;
  is_active: boolean;
  since_version: string | null;
  quick_example: string | null;
  constructor_signature: string | null;
  constructor_description: string | null;
  properties: string | null;
  methods: string | null;
  validation: string | null;
  examples: string | null;
}

export interface CodeExample {
  id: number;
  doc_id: number | null;
  author_id: number | null;
  title: string;
  slug: string;
  icon: string | null;
  code: string;
  content: string | null;
  github_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  doc?: DocContent | null;
}

export interface CodeExamplePayload {
  doc_id: number | null;
  title: string;
  slug: string;
  icon: string | null;
  code: string;
  content: string | null;
  github_url: string | null;
  is_active: boolean;
}