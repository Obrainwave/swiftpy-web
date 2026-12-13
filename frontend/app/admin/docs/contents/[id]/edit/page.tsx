import EditContentClient from "./EditContentClient";

export const instant = false;

export default async function EditDocContentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EditContentClient id={Number(id)} />;
}
