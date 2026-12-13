import EditPostClient from "./EditPostClient";

export const instant = false;

export default async function EditBlogPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EditPostClient id={Number(id)} />;
}
