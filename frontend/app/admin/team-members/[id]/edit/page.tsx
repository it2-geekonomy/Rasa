import { TeamMemberFormScreen } from "@/components/admin/team-member-form-screen";

type Props = { params: Promise<{ id: string }> };

export default async function EditTeamMemberPage({ params }: Props) {
  const { id } = await params;
  return <TeamMemberFormScreen memberId={id} />;
}