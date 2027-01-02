import { SponsorFormScreen } from "@/components/admin/sponsor-form-screen";

export const instant = false;

export default async function EditSponsorAdminPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SponsorFormScreen sponsorId={id} />;
}
