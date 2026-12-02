import type { Metadata } from "next";
import BlogListing from "./components/BlogListing";

export const metadata: Metadata = {
  title: "Blog — SwiftPY",
  description: "Ideas, guides, and practical notes for building with Python.",
  alternates: { canonical: "/blog" },
};

export default function BlogPage() {
  return <BlogListing />;
}
