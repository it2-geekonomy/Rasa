/**
 * Team profile images use the CDN URL directly — no /api/media/display
 * (resize proxy breaks on current Alpine backend image; avoids Docker changes).
 */
export function rasaDisplayImageUrl(
  url: string | null | undefined,
  _width: number,
): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") || trimmed.startsWith("data:")) return trimmed;
  if (!/^https?:\/\//i.test(trimmed)) return trimmed;
  return trimmed;
}