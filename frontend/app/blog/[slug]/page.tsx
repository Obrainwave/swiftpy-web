import type { Metadata } from "next";
import { Suspense, use } from "react";
import BlogPostDetail from "../components/BlogPostDetail";

export const metadata: Metadata = {
  title: "Article — SwiftPY Blog",
  description: "Read articles from the SwiftPY blog.",
};

function Article({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  return <BlogPostDetail slug={decodeURIComponent(slug)} />;
}

export default function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<p role="status" className="mx-auto max-w-7xl px-4 py-10 text-sm text-foreground-muted">Loading article...</p>}>
      <Article params={params} />
    </Suspense>
  );
}
