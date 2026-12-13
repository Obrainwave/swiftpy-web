import { Suspense } from "react";
import type { Metadata } from "next";
import BlogListing from "./components/BlogListing";

export const metadata: Metadata = {
  title: "Blog — SwiftPY",
  description: "Ideas, guides, and practical notes for building with Python.",
  alternates: { canonical: "/blog" },
};

export default function BlogPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10 text-sm text-foreground-muted">
          Loading articles...
        </div>
      }
    >
      <BlogListing />
    </Suspense>
  );
}
