/** Instant /team grid before CMS fetch — same idea as `ARTISTS` in ArtistsGrid. */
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
    key: "dr-bs-ajaikumar", // slug — must match API `slug` so React does not remount cards on CMS refresh
    name: "Dr. B. S. Ajaikumar",
    roleLabel: "Festival Patron & Advisor",
    summary:
      "Oncologist, Entrepreneur & Founder Chairman, HealthCare Global (HCG) Enterprises Ltd. Festival Patron & Chief Advisor of RASA.",
    imageKey: "bsa",
    profileImage: null,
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
    href: null,
  },
  {
    key: "mr-feros-khan",
    name: "Mr. Feros Khan",
    roleLabel: "Festival Curator",
    summary: "Associate Director, HCG Foundation. Sponsors and partner coordination.",
    imageKey: "feros",
    profileImage: null,
    imageObjectPosition: "50% 18%",
    href: null,
  },
  {
    key: "anitha-niranjan",
    name: "Anitha Niranjan",
    roleLabel: "Festival Advisor",
    summary: "Managing Director of Global Healthcare Academy (GHA).",
    imageKey: "anitha",
    profileImage: null,
    imageObjectPosition: "50% 72%",
    href: null,
  },
];