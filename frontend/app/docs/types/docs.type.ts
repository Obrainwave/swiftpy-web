export type DocGroupIconName = string;

export type StandaloneDocSlug = "meet-swiftpy" | "quick-start";

export type DocFeatureIconName = "zap" | "rocket" | "shield" | "puzzle";

export interface DocVersionOption {
  id: number;
  version: string;
  slug: string;
  label?: string;
}

export interface DocCodeBlockData {
  language: string;
  label?: string;
  code: string;
}

export interface DocFeatureItem {
  icon: DocFeatureIconName;
  title: string;
  description: string;
}

export interface DocCalloutBlock {
  label: string;
  text: string;
}

export interface DocBulletItem {
  title?: string;
  text: string;
}

export interface DocStepItem {
  title: string;
  description: string;
}

export interface DocTableBlock {
  headers: string[];
  rows: string[][];
}

export interface DocCtaBlock {
  title: string;
  description: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel?: string;
  secondaryHref?: string;
}

export interface DocSubSection {
  id: string;
  title: string;
  description: string;
  callout?: DocCalloutBlock;
  bullets?: DocBulletItem[];
  steps?: DocStepItem[];
  table?: DocTableBlock;
  code?: DocCodeBlockData;
  cta?: DocCtaBlock;
  children?: Array<{
    id: string;
    title: string;
    description: string;
    callout?: DocCalloutBlock;
    bullets?: DocBulletItem[];
    steps?: DocStepItem[];
    table?: DocTableBlock;
    code?: DocCodeBlockData;
  }>;
}

export interface DocTocItem {
  id: string;
  label: string;
  children?: Array<{
    id: string;
    label: string;
  }>;
}

export interface DocPageData {
  id: string;
  slug: string;
  groupSlug: string;
  groupName: string;
  title: string;
  heroBadge: string;
  heroTitle: string;
  heroDescription: string;
  heroImage?: string | null;
  exampleLink?: string | null;
  introHeading: string;
  introBody: string;
  codeSnippet: DocCodeBlockData;
  featuresHeading?: string;
  features: DocFeatureItem[];
  sections: DocSubSection[];
  toc: DocTocItem[];
  exampleAnchorId?: string;
  rawMarkdown?: string | null;
  renderedGroupDescription?: string | null;
  renderedHtml?: string | null;
}

export interface DocNavItem {
  title: string;
  slug: string;
}

export interface DocNavGroup {
  name: string;
  slug: string;
  icon: string | null;
  image?: string | null;
  description?: string | null;
  exampleLink?: string | null;
  defaultExpanded?: boolean;
  items: DocNavItem[];
}

export interface PublicDocItemDto {
  id: number;
  title: string;
  slug: string;
  content: string;
  doc_version_id: number;
  doc_group_id: number;
  sort_order?: number;
  is_active?: boolean;
  group?: PublicDocGroupDto;
}

export interface PublicDocGroupDto {
  id: number;
  name: string;
  slug: string;
  doc_version_id: number;
  parent_id: number | null;
  subtitle?: string | null;
  description: string | null;
  sort_order: number;
  icon: string | null;
  image: string | null;
  example_link: string | null;
  is_active?: boolean;
  docs?: PublicDocItemDto[];
}

export interface PublicDocVersionDto {
  id: number;
  version: string;
  slug: string;
  description: string | null;
  sort_order: number;
  is_active?: boolean;
  groups?: PublicDocGroupDto[];
}

export interface PublicDocsApiResponse<T> {
  status: boolean;
  message: string;
  data: T;
}
