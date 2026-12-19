import type { PublicTeamMember } from "@/lib/rasa/team-members-api";

/** Instant /team grid before CMS fetch — synced from production GET /team-members/public/team-page */
export type TeamGridCard = {
  key: string;
  name: string;
  roleLabel: string;
  summary: string;
  imageKey: string | null;
  profileImage: string | null;
  imageObjectPosition: string;
  href: string | null;
};

export const TEAM_PAGE_FALLBACK: TeamGridCard[] = [
  {
    key: "dr-bs-ajaikumar",
    name: "Dr. B. S. Ajaikumar",
    roleLabel: "Festival Patron & Advisor",
    summary:
      "Oncologist, Entrepreneur & Founder Chairman, HealthCare Global (HCG) Enterprises Ltd. Festival Patron & Chief Advisor of RASA.",
    imageKey: "bsa",
    profileImage:
      "https://pub-bbab4b37d630465e8c49b68c7d045302.r2.dev/rasa/team/89555c0b-00af-43bb-af9b-fc72c609a1f3-dsc-6680.webp",
    imageObjectPosition: "50% 30%",
    href: "/team/dr-bs-ajaikumar",
  },
  {
    key: "vid-dr-aagnika-ajaikumar",
    name: "Vid. Dr. Aagnika Ajaikumar",
    roleLabel: "Dancer, Festival Director and Curator",
    summary: "Bharatanatyam dancer and doctor, Festival Director and Curator of RASA.",
    imageKey: "aag-team",
    profileImage: null,
    imageObjectPosition: "50% 30%",
    href: "/artists/aagnika",
  },
  {
    key: "sumanth-manjunath",
    name: "Sumanth Manjunath",
    roleLabel: "Violinist and Festival Curator",
    summary:
      "A violinist and one of the organisers of RASA, the son and disciple of the violin maestro Dr. Mysore Manjunath. He gave his first concert at the age of eight and has performed in more than 25 countries.",
    imageKey: "sumanth-portrait",
    profileImage: null,
    imageObjectPosition: "50% 20%",
    href: "/artists/sumanth",
  },
  {
    key: "vrushabh-kc",
    name: "Vrushabh KC",
    roleLabel: "Website designer",
    summary: "AI consultant",
    imageKey: "vkc-team",
    profileImage: null,
    imageObjectPosition: "50% 25%",
    href: "/team/vrushabh-kc",
  },
  {
    key: "mr-feros-khan",
    name: "Mr. Feros Khan",
    roleLabel: "Festival Curator",
    summary: "Associate Director, HCG Foundation. Sponsors and partner coordination.",
    imageKey: "feros",
    profileImage: null,
    imageObjectPosition: "50% 18%",
    href: "/team/mr-feros-khan",
  },
  {
    key: "anitha-niranjan",
    name: "Anitha Niranjan",
    roleLabel: "Festival Advisor",
    summary: "Managing Director of Global Healthcare Academy (GHA).",
    imageKey: "anitha",
    profileImage: null,
    imageObjectPosition: "50% 72%",
    href: "/team/anitha-niranjan",
  },
];

/** Like `byArtistId` — render team profiles immediately, then enrich from API. */
export function teamMemberFallbackBySlug(slug: string): PublicTeamMember | null {
  const card = TEAM_PAGE_FALLBACK.find((c) => c.key === slug);
  if (!card) return null;

  const artistSlug =
    card.href?.startsWith("/artists/") ? card.href.replace("/artists/", "") : null;

  return {
    id: card.key,
    name: card.name,
    slug: card.key,
    roleLabel: card.roleLabel,
    headline: null,
    cardSummary: card.summary,
    biography: null,
    profileImage: card.profileImage,
    imageKey: card.imageKey,
    imageObjectPosition: card.imageObjectPosition,
    sortOrder: TEAM_PAGE_FALLBACK.indexOf(card),
    showOnTeamPage: true,
    pageKind: artistSlug ? "ARTIST_LINK" : "TEAM_PROFILE",
    artistSlug,
    programmeLinks: null,
    isActive: true,
  };
}