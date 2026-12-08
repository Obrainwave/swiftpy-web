import type { Metadata } from "next";
import { Suspense } from "react";
import ApiReferenceClient from "../components/ApiReferenceClient";

interface ApiReferencePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ApiReferencePageProps): Promise<Metadata> {
  const { slug } = await params;
  const title = slug.split("-").filter(Boolean).map(
    (word) => word.charAt(0).toUpperCase() + word.slice(1)
  ).join(" ");
  return {
    title: `${title} — API Reference — SwiftPY`,
    alternates: { canonical: `/api-reference/${encodeURIComponent(slug)}` },
  };
}

async function Reference({ params }: ApiReferencePageProps) {
  const { slug } = await params;
  return <ApiReferenceClient slug={slug} />;
}

export default function ApiReferencePage({ params }: ApiReferencePageProps) {
  return (
    <Suspense fallback={<p role="status" className="mx-auto max-w-7xl px-4 py-10 text-sm text-foreground-muted">Loading API reference...</p>}>
      <Reference params={params} />
    </Suspense>
  );
}
