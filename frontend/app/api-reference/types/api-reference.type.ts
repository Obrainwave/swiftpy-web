export interface PublicApiReference {
  id: number;
  doc_id: number | null;
  name: string;
  slug: string;
  description: string | null;
  class_name: string;
  namespace: string | null;
  import_file: string;
  since_version: string | null;
  quick_example: string | null;
  constructor_signature: string | null;
  constructor_description: string | null;
  properties: string | null;
  methods: string | null;
  validation: string | null;
  examples: string | null;
}

export interface ApiReferenceNavigationGroup {
  id: number;
  title: string;
  references: { id: number; name: string; slug: string }[];
}
