import EditJobClient from "./EditJobClient";

export const instant = false;

export default async function EditAdminJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EditJobClient id={Number(id)} />;
}
