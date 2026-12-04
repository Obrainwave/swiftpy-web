import PostDetailClient from "./PostDetailClient";

export const instant = false;

export default async function BlogPostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PostDetailClient id={Number(id)} />;
}
