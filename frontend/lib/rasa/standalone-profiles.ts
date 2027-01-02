/** CMS artist profiles that have a public page, but stay off the Artists listing. */
export const STANDALONE_ARTIST_SLUGS = ["dr-bs-ajaikumar"] as const;

export const AJAIKUMAR_ARTIST_SLUG = "dr-bs-ajaikumar";

export function isStandaloneArtistSlug(slug: string | null | undefined): boolean {
  if (!slug) return false;
  return (STANDALONE_ARTIST_SLUGS as readonly string[]).includes(slug);
}

export function isListedOnArtistsPage(artist: {
  slug: string;
  socialLinks?: { listedOnArtistsPage?: boolean } | null;
}): boolean {
  if (isStandaloneArtistSlug(artist.slug)) return false;
  return artist.socialLinks?.listedOnArtistsPage !== false;
}

export function publicProfileHref(slug: string): string {
  return isStandaloneArtistSlug(slug) ? `/team/${slug}` : `/artists/${slug}`;
}
