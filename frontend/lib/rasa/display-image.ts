/** On-site display URLs — never pull multi‑MB originals from R2 in the browser. */
export function rasaDisplayImageUrl(
  url: string | null | undefined,
  width: number,
): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") || trimmed.startsWith("data:")) return trimmed;
  if (!/^https?:\/\//i.test(trimmed)) return trimmed;
  const w = Math.min(960, Math.max(96, Math.round(width)));
  return `/api/media/display?w=${w}&url=${encodeURIComponent(trimmed)}`;
}