import EditAuthorPostClient from "./EditAuthorPostClient";

export const instant = false;

export default async function EditAuthorPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EditAuthorPostClient id={Number(id)} />;
}
