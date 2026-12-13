import JobDetailClient from "./JobDetailClient";

export const instant = false;

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <JobDetailClient slug={decodeURIComponent(slug)} />;
}
