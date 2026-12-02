import { Suspense } from "react";
import type { Metadata } from "next";
import DocsClient from "../components/DocsClient";
import {
  buildDocsRouteMetadata,
  DocsServerView,
} from "../components/DocsServerView";

interface DocsGroupPageProps {
  params: Promise<{ groupSlug: string }>;
}

export function generateMetadata({
  params,
}: DocsGroupPageProps): Promise<Metadata> {
  return buildDocsRouteMetadata(params);
}

export default function DocsGroupPage({ params }: DocsGroupPageProps) {
  return (
    <Suspense fallback={<DocsClient />}>
      <DocsServerView paramsPromise={params} />
    </Suspense>
  );
}
