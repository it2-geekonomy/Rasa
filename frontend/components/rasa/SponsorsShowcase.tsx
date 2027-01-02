"use client";

import { useEffect, useMemo, useState } from "react";
import {
  fetchPublicSponsors,
  PARTNER_TIERS,
  resolveSponsorLogoUrl,
  SPONSOR_TIERS,
  type PublicSponsor,
  type SponsorTier,
} from "@/lib/rasa/sponsors-api";

const TIER_SCALE: Record<
  SponsorTier,
  {
    boxClass: string;
    logoClass: string;
  }
> = {
  TITLE_SPONSOR: {
    boxClass: "min-h-[7.5rem] sm:min-h-[9.5rem]",
    logoClass:
      "h-auto max-h-[96px] max-w-[min(100%,220px)] sm:max-h-[125px] sm:max-w-[min(100%,280px)]",
  },
  RASA_PARTNER: {
    boxClass: "min-h-[9rem] sm:min-h-[11rem]",
    logoClass:
      "h-auto max-h-[120px] max-w-[min(100%,300px)] sm:max-h-[156px] sm:max-w-[min(100%,420px)]",
  },
  ROOTS_PARTNER: {
    boxClass: "min-h-[7.5rem] sm:min-h-[9.5rem]",
    logoClass:
      "h-auto max-h-[92px] max-w-[min(100%,220px)] sm:max-h-[115px] sm:max-w-[min(100%,280px)]",
  },
  RHYTHM_PARTNER: {
    boxClass: "min-h-[7.5rem] sm:min-h-[9.5rem]",
    logoClass:
      "h-auto max-h-[72px] max-w-[min(100%,170px)] sm:max-h-[86px] sm:max-w-[min(100%,210px)]",
  },
  RAAGA_PARTNER: {
    boxClass: "min-h-[5.5rem] sm:min-h-[6.5rem]",
    logoClass: "h-9 w-auto max-w-[min(100%,115px)] sm:h-10 sm:max-w-[min(100%,130px)]",
  },
  INDIVIDUALS: {
    boxClass: "min-h-[4.5rem] sm:min-h-[5.5rem]",
    logoClass: "h-8 w-auto max-w-[min(100%,105px)] sm:h-9 sm:max-w-[min(100%,120px)]",
  },
  WEBSITE_PARTNER: {
    boxClass: "min-h-[5.5rem] sm:min-h-[6.5rem]",
    logoClass:
      "h-14 w-auto max-w-[min(100%,180px)] max-lg:h-16 max-lg:max-w-[min(100%,168px)] sm:max-lg:max-w-[min(100%,200px)] lg:h-16 lg:max-w-[min(100%,200px)]",
  },
  EVENT_PARTNER: {
    boxClass: "min-h-[5.5rem] sm:min-h-[6.5rem]",
    logoClass:
      "h-14 w-auto max-w-[min(100%,180px)] max-lg:h-16 max-lg:max-w-[min(100%,168px)] sm:max-lg:max-w-[min(100%,200px)] lg:h-16 lg:max-w-[min(100%,200px)]",
  },
  HOSPITALITY_PARTNER: {
    boxClass: "min-h-[5.5rem] sm:min-h-[6.5rem]",
    logoClass:
      "h-14 w-auto max-w-[min(100%,180px)] max-lg:h-16 max-lg:max-w-[min(100%,168px)] sm:max-lg:max-w-[min(100%,200px)] lg:h-16 lg:max-w-[min(100%,200px)]",
  },
  CUSTOM_PARTNER: {
    boxClass: "min-h-[5.5rem] sm:min-h-[6.5rem]",
    logoClass:
      "h-14 w-auto max-w-[min(100%,180px)] max-lg:h-16 max-lg:max-w-[min(100%,168px)] sm:max-lg:max-w-[min(100%,200px)] lg:h-16 lg:max-w-[min(100%,200px)]",
  },
};

/** Square media / radio logos (e.g. Red FM) — taller than default custom partners. */
const MEDIA_CUSTOM_SCALE = {
  boxClass: "min-h-[6.5rem] sm:min-h-[8rem]",
  logoClass:
    "h-[4.25rem] w-auto max-w-[min(100%,220px)] max-lg:h-[4.75rem] max-lg:max-w-[min(100%,180px)] sm:max-lg:max-w-[min(100%,220px)] lg:h-20 lg:max-w-[min(100%,260px)]",
};

function isMediaCustomPartner(tier: SponsorTier, label: string) {
  return (
    tier === "CUSTOM_PARTNER" &&
    /media|press|radio|broadcast|digital|social/i.test(label)
  );
}

function resolveTierScale(tier: SponsorTier, label: string) {
  if (isMediaCustomPartner(tier, label)) {
    return MEDIA_CUSTOM_SCALE;
  }
  return TIER_SCALE[tier];
}

type PartnerColumn = {
  id: string;
  tierKey: SponsorTier;
  label: string;
  accent: string;
  sponsors: PublicSponsor[];
};

const CUSTOM_PARTNER_ACCENTS = ["#665869", "#7d4e57", "#2b5c6b", "#4e6b3d"] as const;

function customPartnerColumnRank(label: string): number {
  const norm = label.trim().toLowerCase();
  if (norm.includes("movement")) return 10;
  if (norm.includes("radio")) return 20;
  if (norm.includes("outreach")) return 30;
  return 50;
}

function compareCustomPartnerBuckets(
  a: { label: string; sponsors: PublicSponsor[] },
  b: { label: string; sponsors: PublicSponsor[] },
) {
  const byRank = customPartnerColumnRank(a.label) - customPartnerColumnRank(b.label);
  if (byRank !== 0) return byRank;
  const minOrder = (list: PublicSponsor[]) =>
    Math.min(...list.map((s) => s.displayOrder ?? 0));
  return minOrder(a.sponsors) - minOrder(b.sponsors);
}

function TierIcon({ tier, label }: { tier: SponsorTier; label: string }) {
  const shared = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  let kind: SponsorTier | "TRAVEL" | "FOOD" | "MEDIA" | "MOVEMENT" | "BUSINESS" = tier;
  if (tier === "CUSTOM_PARTNER") {
    const lower = label.toLowerCase();
    if (/travel|transport|flight|air|cab|mobility/.test(lower)) kind = "TRAVEL";
    else if (/food|drink|beverage|culinary|dining|cater/.test(lower)) kind = "FOOD";
    else if (/media|press|radio|broadcast|digital|social/.test(lower)) kind = "MEDIA";
    else if (/movement|dance/.test(lower)) kind = "MOVEMENT";
    else if (/hospitality|hotel|stay|resort/.test(lower)) kind = "HOSPITALITY_PARTNER";
    else if (/business|corporate|company|enterprise/.test(lower)) kind = "BUSINESS";
  }

  switch (kind) {
    case "TITLE_SPONSOR":
      return (
        <svg {...shared}>
          <path d="M4 17h16M5 14 3.5 6.5 9 10l3-5 3 5 5.5-3.5L19 14Z" />
        </svg>
      );
    case "RASA_PARTNER":
      return (
        <svg {...shared}>
          <path d="M12 3l2.1 5.6L20 10.5l-5.9 1.9L12 18l-2.1-5.6L4 10.5l5.9-1.9Z" />
          <path d="M19 4v3M20.5 5.5h-3" />
        </svg>
      );
    case "ROOTS_PARTNER":
      return (
        <svg {...shared}>
          <path d="M12 21V10" />
          <path d="M12 15c-4.5 0-7-2.4-7-6.5C9.5 8.5 12 10.8 12 15Z" />
          <path d="M12 12c4.5 0 7-2.4 7-6.5C14.5 5.5 12 7.8 12 12Z" />
        </svg>
      );
    case "RHYTHM_PARTNER":
      return (
        <svg {...shared}>
          <path d="M9 17.5V6l10-2v11.5" />
          <circle cx="6.5" cy="17.5" r="2.5" />
          <circle cx="16.5" cy="15.5" r="2.5" />
        </svg>
      );
    case "RAAGA_PARTNER":
      return (
        <svg {...shared}>
          <path d="M11 17V5c2.8 0 5 1.4 5 3.8" />
          <circle cx="8.5" cy="17" r="2.5" />
        </svg>
      );
    case "INDIVIDUALS":
      return (
        <svg {...shared}>
          <path d="M12 20s-7-4.5-7-9.4A4.1 4.1 0 0 1 12 7.2a4.1 4.1 0 0 1 7 3.4c0 4.9-7 9.4-7 9.4Z" />
        </svg>
      );
    case "WEBSITE_PARTNER":
      return (
        <svg {...shared}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18" />
          <ellipse cx="12" cy="12" rx="3.8" ry="9" />
        </svg>
      );
    case "EVENT_PARTNER":
      return (
        <svg {...shared}>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M3 10h18M8 3v4M16 3v4" />
        </svg>
      );
    case "HOSPITALITY_PARTNER":
      return (
        <svg {...shared}>
          <path d="M3 21h18M5 21V7l7-4 7 4v14" />
          <path d="M9.5 21v-5h5v5" />
          <path d="M9.5 10h.01M14.5 10h.01M9.5 13h.01M14.5 13h.01" />
        </svg>
      );
    case "MOVEMENT":
      return (
        <svg {...shared}>
          <circle cx="12" cy="5" r="2" />
          <path d="M8 21l2.2-6.2L8 12.5 12 10l3.2 2.2L18 9" />
          <path d="M10.2 14.8 14 16.5 15.5 21" />
        </svg>
      );
    case "TRAVEL":
      return (
        <svg {...shared}>
          <circle cx="12" cy="12" r="9" />
          <polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5" />
        </svg>
      );
    case "FOOD":
      return (
        <svg {...shared}>
          <path d="M5 11h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5v-4Z" />
          <path d="M16 12h2a2 2 0 0 1 0 4h-2" />
          <path d="M8 7c0-1.2 1-1.8 1-3M12 7c0-1.2 1-1.8 1-3" />
        </svg>
      );
    case "MEDIA":
      return (
        <svg {...shared}>
          <path d="M3 11v2a1 1 0 0 0 1 1h3l7 4V6l-7 4H4a1 1 0 0 0-1 1Z" />
          <path d="M17.5 9.5a3.5 3.5 0 0 1 0 5" />
        </svg>
      );
    case "BUSINESS":
      return (
        <svg {...shared}>
          <rect x="3" y="8" width="18" height="12" rx="2" />
          <path d="M8 8V6.5A1.5 1.5 0 0 1 9.5 5h5A1.5 1.5 0 0 1 16 6.5V8" />
          <path d="M3 13h18" />
          <path d="M12 13v2" />
        </svg>
      );
      default:
      return (
        <svg {...shared}>
          <circle cx="12" cy="9" r="5" />
          <path d="M9 13.5V21l3-1.8 3 1.8v-7.5" />
        </svg>
      );
  }
}

const BENTO_MAIN_KEYS = new Set<SponsorTier>([
  "TITLE_SPONSOR",
  "RHYTHM_PARTNER",
  "RASA_PARTNER",
  "ROOTS_PARTNER",
  "RAAGA_PARTNER",
]);

function TierCell({
  tier,
  label,
  accent,
  items,
  className = "",
  bodyClassName = "",
  headerClassName = "",
}: {
  tier: SponsorTier;
  label: string;
  accent: string;
  items: PublicSponsor[];
  className?: string;
  bodyClassName?: string;
  headerClassName?: string;
}) {
  const scale = resolveTierScale(tier, label);
  const validItems = items.filter((s) => Boolean(resolveSponsorLogoUrl(s.logoUrl)));
  return (
    <div className={`flex min-w-0 flex-col bg-white ${className}`}>
      <div className={`flex items-center justify-center gap-2 border-b border-line bg-tint/55 px-3 py-2.5 text-center sm:px-4 sm:py-3 ${headerClassName}`}>
        <span className="inline-flex shrink-0 items-center" style={{ color: accent }}>
          <TierIcon tier={tier} label={label} />
        </span>
        <h3 className="font-display text-[0.92rem] font-semibold leading-snug capitalize text-plum sm:text-[1rem]">
          {label}
        </h3>
      </div>

      <div className={`flex flex-1 items-center justify-center p-4 sm:p-6 ${bodyClassName}`}>
        <div
          className={`flex w-full items-center justify-center gap-x-5 gap-y-4 sm:gap-x-7 sm:gap-y-5 ${
            tier === "RHYTHM_PARTNER" ? "flex-col" : "flex-wrap"
          } ${scale.boxClass}`}
        >
          {validItems.map((sponsor) => {
            const src = resolveSponsorLogoUrl(sponsor.logoUrl)!;
            return (
              <div
                key={sponsor.id}
                className="flex max-w-full items-center justify-center px-1"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={`${sponsor.name} — ${label}`}
                  loading="lazy"
                  className={`block w-auto object-contain ${scale.logoClass}`}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function SponsorsShowcase() {
  const [sponsors, setSponsors] = useState<PublicSponsor[] | null>(null);

  useEffect(() => {
    let cancel = false;
    fetchPublicSponsors()
      .then((rows) => {
        if (!cancel) setSponsors(rows);
      })
      .catch(() => {
        if (!cancel) setSponsors([]);
      });
    return () => {
      cancel = true;
    };
  }, []);

  const groupedByKey = useMemo(() => {
    const map = new Map<SponsorTier, { label: string; accent: string; sponsors: PublicSponsor[] }>();
    if (!sponsors) return map;
    for (const tier of SPONSOR_TIERS) {
      const list = sponsors.filter((s) => s.tier === tier.key);
      if (list.length > 0) {
        map.set(tier.key, { label: tier.label, accent: tier.accent, sponsors: list });
      }
    }
    return map;
  }, [sponsors]);

  const extraGroups = useMemo(() => {
    if (!sponsors) return [];
    return SPONSOR_TIERS.filter((t) => !BENTO_MAIN_KEYS.has(t.key))
      .map((tier) => ({
        ...tier,
        sponsors: sponsors.filter((s) => s.tier === tier.key),
      }))
      .filter((group) => group.sponsors.length > 0);
  }, [sponsors]);

  const partnerColumns = useMemo<PartnerColumn[]>(() => {
    if (!sponsors) return [];

    const presetCols: PartnerColumn[] = PARTNER_TIERS.map((tier) => ({
      id: tier.key,
      tierKey: tier.key,
      label: tier.label,
      accent: tier.accent,
      sponsors: sponsors.filter((s) => s.tier === tier.key),
    })).filter((col) => col.sponsors.length > 0);

    const customBuckets = new Map<string, { label: string; sponsors: PublicSponsor[] }>();
    for (const s of sponsors) {
      if (s.tier !== "CUSTOM_PARTNER") continue;
      const rawLabel = (s.partnerLabel || "Partner").trim();
      const normKey = rawLabel.toLowerCase();
      const existing = customBuckets.get(normKey);
      if (existing) {
        existing.sponsors.push(s);
      } else {
        customBuckets.set(normKey, { label: rawLabel, sponsors: [s] });
      }
    }

    const customBucketsSorted = Array.from(customBuckets.entries()).sort(([, a], [, b]) =>
      compareCustomPartnerBuckets(a, b),
    );

    const customCols: PartnerColumn[] = customBucketsSorted.map(([normKey, bucket], index) => ({
      id: `custom-${normKey}`,
      tierKey: "CUSTOM_PARTNER",
      label: bucket.label,
      accent: /movement/i.test(bucket.label)
        ? "#b45309"
        : CUSTOM_PARTNER_ACCENTS[index % CUSTOM_PARTNER_ACCENTS.length],
      sponsors: [...bucket.sponsors].sort((x, y) => x.displayOrder - y.displayOrder),
    }));

    const websiteCols = presetCols.filter((col) => col.tierKey === "WEBSITE_PARTNER");
    const laterPresetCols = presetCols.filter((col) => col.tierKey !== "WEBSITE_PARTNER");
    const movementCols = customCols.filter((col) => /movement/i.test(col.label));
    const otherCustomCols = customCols.filter((col) => !/movement/i.test(col.label));

    return [...websiteCols, ...movementCols, ...laterPresetCols, ...otherCustomCols];
  }, [sponsors]);

  if (sponsors === null) {
    return (
      <div className="rounded-rasa border border-line bg-white p-6 text-sm text-muted">
        Loading sponsors…
      </div>
    );
  }

  if (groupedByKey.size === 0 && partnerColumns.length === 0) {
    return (
      <div className="rounded-rasa border border-line bg-white p-6 text-sm text-muted">
        Sponsors & Partners will be announced soon.
      </div>
    );
  }

  const titleGroup = groupedByKey.get("TITLE_SPONSOR");
  const rhythmGroup = groupedByKey.get("RHYTHM_PARTNER");
  const raagaGroup = groupedByKey.get("RAAGA_PARTNER");
  const rasaGroup = groupedByKey.get("RASA_PARTNER");
  const rootsGroup = groupedByKey.get("ROOTS_PARTNER");

  const hasMainLeft = Boolean(rasaGroup || rootsGroup);
  const hasMainRight = Boolean(titleGroup || rhythmGroup);
  const hasTopSection = hasMainLeft || hasMainRight;
  const hasBottomSection = Boolean(raagaGroup || partnerColumns.length > 0);
  const partnerColsGrid =
    partnerColumns.length >= 3
      ? "grid-cols-2 sm:grid-cols-6"
      : partnerColumns.length === 2
        ? "grid-cols-2"
        : "grid-cols-1";

  return (
    <div className="space-y-6">
      {hasTopSection || hasBottomSection ? (
        <div className="flex flex-col gap-px overflow-hidden rounded-rasa border border-line bg-line">
          {hasTopSection ? (
            <div
              className={`grid gap-px bg-line ${
                hasMainLeft && hasMainRight
                  ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-[2fr_1.05fr]"
                  : "grid-cols-1"
              }`}
            >
              {hasMainLeft ? (
                <div className="flex flex-col gap-px bg-line">
                  {rasaGroup ? (
                    <TierCell
                      tier="RASA_PARTNER"
                      label={rasaGroup.label}
                      accent={rasaGroup.accent}
                      items={rasaGroup.sponsors}
                      className="flex-1"
                      bodyClassName="py-5 sm:py-8"
                    />
                  ) : null}
                  {rootsGroup ? (
                    <TierCell
                      tier="ROOTS_PARTNER"
                      label={rootsGroup.label}
                      accent={rootsGroup.accent}
                      items={rootsGroup.sponsors}
                      className="flex-1"
                    />
                  ) : null}
                </div>
              ) : null}

              {hasMainRight ? (
                <div className="flex flex-col gap-px bg-line">
                  {titleGroup ? (
                    <TierCell
                      tier="TITLE_SPONSOR"
                      label={titleGroup.label}
                      accent={titleGroup.accent}
                      items={titleGroup.sponsors}
                      className="flex-1"
                    />
                  ) : null}
                  {rhythmGroup ? (
                    <TierCell
                      tier="RHYTHM_PARTNER"
                      label={rhythmGroup.label}
                      accent={rhythmGroup.accent}
                      items={rhythmGroup.sponsors}
                      className="flex-1"
                    />
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {hasBottomSection ? (
            <div
              className={`grid gap-px bg-line ${
                raagaGroup && partnerColumns.length > 0
                  ? "grid-cols-1 lg:grid-cols-[1.05fr_2fr]"
                  : "grid-cols-1"
              }`}
            >
              {raagaGroup ? (
                <TierCell
                  tier="RAAGA_PARTNER"
                  label={raagaGroup.label}
                  accent={raagaGroup.accent}
                  items={raagaGroup.sponsors}
                  className="h-full"
                />
              ) : null}

              {partnerColumns.length > 0 ? (
                <div className={`grid h-full gap-px bg-line ${partnerColsGrid}`}>
                  {partnerColumns.map((col, idx) => {
                    const count = partnerColumns.length;
                    const remainder = count % 3;
                    const inLastWideRow = idx >= count - (remainder || 3);
                    const wideSpan =
                      count < 3
                        ? ""
                        : remainder === 2 && inLastWideRow
                          ? "sm:col-span-3"
                          : remainder === 1 && idx === count - 1
                            ? "sm:col-span-2 sm:col-start-3"
                            : "sm:col-span-2";
                    const centerOddLast =
                      count > 1 && count % 2 === 1 && idx === count - 1;
                    const cell = (
                      <TierCell
                        key={col.id}
                        tier={col.tierKey}
                        label={col.label}
                        accent={col.accent}
                        items={col.sponsors}
                        className={`h-full ${wideSpan} ${
                          centerOddLast
                            ? "w-[calc(50%-0.5px)] sm:w-full"
                            : ""
                        }`}
                        headerClassName="min-h-[4.5rem]"
                      />
                    );
                    if (!centerOddLast) return cell;
                    return (
                      <div
                        key={col.id}
                        className="col-span-2 flex justify-center bg-white sm:contents"
                      >
                        {cell}
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {extraGroups.length > 0 ? (
        <div className="divide-y divide-line overflow-hidden rounded-rasa border border-line bg-white">
          {extraGroups.map((group) => (
            <TierCell
              key={group.key}
              tier={group.key}
              label={group.label}
              accent={group.accent}
              items={group.sponsors}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
