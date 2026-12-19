import { TeamMemberDetailScreen } from "@/components/admin/team-member-detail-screen";

type Props = { params: Promise<{ id: string }> };

export default async function AdminTeamMemberDetailPage({ params }: Props) {
  const { id } = await params;
  return <TeamMemberDetailScreen memberId={id} />;
}