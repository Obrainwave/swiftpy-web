import { Suspense } from "react";
import type { Metadata } from "next";
import DocsClient from "../../components/DocsClient";
import {
  buildDocsRouteMetadata,
  DocsServerView,
} from "../../components/DocsServerView";

interface DocsTopicPageProps {
  params: Promise<{ groupSlug: string; docSlug: string }>;
}

export function generateMetadata({
  params,
}: DocsTopicPageProps): Promise<Metadata> {
  return buildDocsRouteMetadata(params);
}

export default function DocsTopicPage({ params }: DocsTopicPageProps) {
  return (
    <Suspense fallback={<DocsClient />}>
      <DocsServerView paramsPromise={params} />
    </Suspense>
  );
}
