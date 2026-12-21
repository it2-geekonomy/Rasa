import { API_BASE } from "@/lib/admin/api";
import { publicApi } from "@/lib/public-api";

export type TeamMemberPageKind = "TEAM_PROFILE" | "ARTIST_LINK";

export type ProgrammeLink = { label: string; href: string };

export type PublicTeamMemberEventSession = {
  id: string;
  sessionName: string | null;
  startAt: string;
  endAt: string;
  price: string | number;
  status: string;
  venue: { id: string; name: string } | null;
};

export type PublicTeamMemberPhoto = {
  id: string;
  imageUrl: string;
};

export type PublicTeamMemberEventLink = {
  role: string | null;
  sortOrder: number;
  event: {
    id: string;
    title: string;
    slug: string;
    shortDescription?: string | null;
    category?: string | null;
    eventType?: string | null;
    bookingMode?: string | null;
    sessions?: PublicTeamMemberEventSession[];
  };
};

export type PublicTeamMember = {
  id: string;
  name: string;
  slug: string;
  roleLabel: string;
  headline: string | null;
  cardSummary: string | null;
  biography: string | null;
  profileImage: string | null;
  imageKey: string | null;
  imageObjectPosition: string;
  sortOrder: number;
  showOnTeamPage: boolean;
  pageKind: TeamMemberPageKind;
  artistSlug: string | null;
  programmeLinks: ProgrammeLink[] | null;
  isActive: boolean;
  events?: PublicTeamMemberEventLink[];
  photos?: PublicTeamMemberPhoto[];
};

const API_ORIGIN = API_BASE.replace(/\/api\/?$/, "");

export function resolveTeamMemberImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("data:")) return trimmed;
  if (trimmed.startsWith("/uploads/")) return `${API_ORIGIN}${trimmed}`;
  if (trimmed.startsWith("/")) return trimmed;
  return `/${trimmed}`;
}

export function teamMemberPublicHref(member: Pick<PublicTeamMember, "pageKind" | "slug" | "artistSlug">): string | null {
  if (member.pageKind === "ARTIST_LINK" && member.artistSlug) {
    return `/artists/${member.artistSlug}`;
  }
  if (member.pageKind === "TEAM_PROFILE") {
    return `/team/${member.slug}`;
  }
  return null;
}

/** Links on /team cards only — not every TEAM_PROFILE has a public page yet. */
export function teamMemberCardLinkHref(
  member: Pick<PublicTeamMember, "pageKind" | "slug" | "artistSlug">,
): string | null {
  if (member.pageKind === "ARTIST_LINK" && member.artistSlug) {
    return `/artists/${member.artistSlug}`;
  }
  if (member.pageKind === "TEAM_PROFILE" && member.slug === "dr-bs-ajaikumar") {
    return `/team/${member.slug}`;
  }
  return null;
}

export async function fetchTeamPageMembers(): Promise<PublicTeamMember[]> {
  const res = await publicApi<PublicTeamMember[] | { data: PublicTeamMember[] }>(
    "/team-members/public/team-page",
  );
  return Array.isArray(res) ? res : (res?.data ?? []);
}

export async function fetchTeamMemberBySlug(slug: string): Promise<PublicTeamMember> {
  const res = await publicApi<PublicTeamMember | { data: PublicTeamMember }>(
    `/team-members/public/slug/${encodeURIComponent(slug)}`,
  );
  return res && "data" in res && res.data ? res.data : (res as PublicTeamMember);
}