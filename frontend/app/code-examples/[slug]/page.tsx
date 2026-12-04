import type { Metadata } from "next";
import CodeExampleDetailClient from "../components/CodeExampleDetailClient";

interface CodeExamplePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: CodeExamplePageProps): Promise<Metadata> {
  const { slug } = await params;
  const title = slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return {
    title: `${title} — Code Examples — SwiftPY`,
    description: `View the SwiftPY ${title} code example and explanation.`,
    alternates: {
      canonical: `/code-examples/${encodeURIComponent(slug)}`,
    },
  };
}

export default async function CodeExamplePage({
  params,
}: CodeExamplePageProps) {
  const { slug } = await params;
  return <CodeExampleDetailClient slug={slug} />;
}
