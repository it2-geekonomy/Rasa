import { ARTISTS } from "@/lib/rasa/catalog";

export type ProgrammePersonLink = {
  href: string;
  name: string;
  sortOrder: number;
  slugKey: string;
  /** Preserves pre-change behaviour when CMS sort_order ties: artists, then team. */
  group: 0 | 1;
  tie: number;
};

/**
 * Programme name links — one list sorted by `sortOrder` (artists + team share the same scale).
 * Production snapshot for Mahabharata discussion: see PROGRAMME_PEOPLE_ORDER_OVERRIDE below.
 */
export function mergeProgrammePeopleLinks(
  liveArtists: Array<{ slug: string; name: string; sortOrder?: number }> | undefined,
  liveTeamMembers:
    | Array<{
        slug: string;
        name: string;
        pageKind: "TEAM_PROFILE" | "ARTIST_LINK";
        artistSlug: string | null;
        sortOrder?: number;
      }>
    | undefined,
  staticArtistIds: string[] | undefined,
  eventSlug?: string,
  eventCatalogId?: string,
): Array<{ href: string; name: string }> {
  const rows: ProgrammePersonLink[] = [];

  if (liveArtists !== undefined) {
    liveArtists.forEach((a, index) => {
      rows.push({
        href: `/artists/${a.slug}`,
        name: a.name.trim().replace(/\s+/g, " "),
        sortOrder: a.sortOrder ?? index,
        slugKey: a.slug,
        group: 0,
        tie: index,
      });
    });
    (liveTeamMembers ?? []).forEach((m, index) => {
      const href =
        m.pageKind === "ARTIST_LINK" && m.artistSlug
          ? `/artists/${m.artistSlug}`
          : `/team/${m.slug}`;
      rows.push({
        href,
        name: m.name.trim().replace(/\s+/g, " "),
        sortOrder: m.sortOrder ?? index,
        slugKey: m.pageKind === "ARTIST_LINK" && m.artistSlug ? m.artistSlug : m.slug,
        group: 1,
        tie: index,
      });
    });
  } else {
    (staticArtistIds ?? []).forEach((id, index) => {
      const a = ARTISTS.find((x) => x.id === id);
      if (!a) return;
      rows.push({
        href: `/artists/${a.id}`,
        name: a.n,
        sortOrder: index,
        slugKey: a.id,
        group: 0,
        tie: index,
      });
    });
  }

  const overrideKey = eventSlug ?? eventCatalogId;
  const override = overrideKey ? PROGRAMME_PEOPLE_ORDER_OVERRIDE[overrideKey] : undefined;
  if (override) {
    rows.sort(
      (a, b) =>
        rankSlug(a.slugKey, override) - rankSlug(b.slugKey, override) || a.name.localeCompare(b.name),
    );
  } else {
    rows.sort(
      (a, b) =>
        a.sortOrder - b.sortOrder ||
        a.group - b.group ||
        a.tie - b.tie ||
        a.name.localeCompare(b.name),
    );
  }

  return rows.map(({ href, name }) => ({ href, name }));
}

function rankSlug(slugKey: string, order: string[]): number {
  const lower = slugKey.toLowerCase();
  const idx = order.findIndex((token) => lower === token.toLowerCase() || lower.includes(token.toLowerCase()));
  return idx < 0 ? 999 : idx;
}

/**
 * Mahabharata discussion card — Amish first (CMS), then Dr B.S. Ajaikumar, then Nritya Naada artists.
 */
const PROGRAMME_PEOPLE_ORDER_OVERRIDE: Record<string, string[]> = {
  u8: ["amish-tripathi", "dr-bs-ajaikumar", "sumanth", "labonee", "aagnika"],
  "interactive-discussion-mahabharata": [
    "amish-tripathi",
    "dr-bs-ajaikumar",
    "sumanth",
    "labonee",
    "aagnika",
  ],
};