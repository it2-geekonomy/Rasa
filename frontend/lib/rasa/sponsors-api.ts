import { API_BASE } from "@/lib/admin/api";
import { publicApi } from "@/lib/public-api";

export type SponsorTier =
  | "TITLE_SPONSOR"
  | "RASA_PARTNER"
  | "ROOTS_PARTNER"
  | "RHYTHM_PARTNER"
  | "RAAGA_PARTNER"
  | "INDIVIDUALS";

export type PublicSponsor = {
  id: string;
  name: string;
  tier: SponsorTier;
  logoUrl: string;
  displayOrder: number;
  isActive: boolean;
};

export const SPONSOR_TIERS: readonly {
  key: SponsorTier;
  label: string;
  accent: string;
}[] = [
  { key: "TITLE_SPONSOR", label: "Title Sponsor", accent: "#7d131a" },
  { key: "RASA_PARTNER", label: "RASA Partner", accent: "#0d3a41" },
  { key: "ROOTS_PARTNER", label: "Roots Partner", accent: "#183b8c" },
  { key: "RHYTHM_PARTNER", label: "Rhythm Partner", accent: "#c89428" },
  { key: "RAAGA_PARTNER", label: "Raaga Partner", accent: "#8b7cc8" },
  { key: "INDIVIDUALS", label: "Individuals", accent: "#2f781d" },
];

export const SPONSOR_TIER_MAP: Record<
  SponsorTier,
  { key: SponsorTier; label: string; accent: string }
> = Object.fromEntries(SPONSOR_TIERS.map((t) => [t.key, t])) as Record<
  SponsorTier,
  { key: SponsorTier; label: string; accent: string }
>;

const API_ORIGIN = API_BASE.replace(/\/api\/?$/, "");

export function resolveSponsorLogoUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("data:")) return trimmed;
  if (trimmed.startsWith("/uploads/")) return `${API_ORIGIN}${trimmed}`;
  if (trimmed.startsWith("/")) return trimmed;
  return `/${trimmed}`;
}

export async function fetchPublicSponsors(): Promise<PublicSponsor[]> {
  const res = await publicApi<PublicSponsor[] | { data: PublicSponsor[] }>("/sponsors/public");
  return Array.isArray(res) ? res : (res?.data ?? []);
}
