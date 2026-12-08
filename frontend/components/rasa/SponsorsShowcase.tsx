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
    gridClass: (count: number) => string;
  }
> = {
  TITLE_SPONSOR: {
    boxClass: "h-44 sm:h-52",
    logoClass: "max-h-[175px] max-w-[440px] max-sm:max-h-[124px] max-sm:max-w-[300px]",
    gridClass: (count) => (count > 1 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"),
  },
  RASA_PARTNER: {
    boxClass: "h-40 sm:h-48",
    logoClass: "max-h-[150px] max-w-[380px] max-sm:max-h-[112px] max-sm:max-w-[270px]",
    gridClass: (count) => (count > 1 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"),
  },
  ROOTS_PARTNER: {
    boxClass: "h-36 sm:h-44",
    logoClass: "max-h-[135px] max-w-[330px] max-sm:max-h-[104px] max-sm:max-w-[250px]",
    gridClass: (count) => (count > 1 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"),
  },
  RHYTHM_PARTNER: {
    boxClass: "h-24 sm:h-32",
    logoClass: "max-h-[80px] max-w-[195px] max-sm:max-h-[66px] max-sm:max-w-[160px]",
    gridClass: (count) =>
      count >= 3
        ? "grid-cols-1 sm:grid-cols-2 md:grid-cols-3"
        : count === 2
          ? "grid-cols-1 sm:grid-cols-2"
          : "grid-cols-1",
  },
  RAAGA_PARTNER: {
    boxClass: "h-20 sm:h-24",
    logoClass: "max-h-[58px] max-w-[140px] max-sm:max-h-[50px] max-sm:max-w-[120px]",
    gridClass: (count) =>
      count >= 3
        ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4"
        : count === 2
          ? "grid-cols-1 sm:grid-cols-2"
          : "grid-cols-1",
  },
  INDIVIDUALS: {
    boxClass: "h-16 sm:h-20",
    logoClass: "max-h-[46px] max-w-[115px] max-sm:max-h-[42px] max-sm:max-w-[100px]",
    gridClass: (count) =>
      count >= 3
        ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4"
        : count === 2
          ? "grid-cols-1 sm:grid-cols-2"
          : "grid-cols-1",
  },
  WEBSITE_PARTNER: {
    boxClass: "h-20 sm:h-24",
    logoClass: "max-h-[64px] max-w-[150px] max-sm:max-h-[54px] max-sm:max-w-[130px]",
    gridClass: (count) => (count > 1 ? "grid-cols-2" : "grid-cols-1"),
  },
  EVENT_PARTNER: {
    boxClass: "h-20 sm:h-24",
    logoClass: "max-h-[64px] max-w-[150px] max-sm:max-h-[54px] max-sm:max-w-[130px]",
    gridClass: (count) => (count > 1 ? "grid-cols-2" : "grid-cols-1"),
  },
  HOSPITALITY_PARTNER: {
    boxClass: "h-20 sm:h-24",
    logoClass: "max-h-[64px] max-w-[150px] max-sm:max-h-[54px] max-sm:max-w-[130px]",
    gridClass: (count) => (count > 1 ? "grid-cols-2" : "grid-cols-1"),
  },
  CUSTOM_PARTNER: {
    boxClass: "h-20 sm:h-24",
    logoClass: "max-h-[64px] max-w-[150px] max-sm:max-h-[54px] max-sm:max-w-[130px]",
    gridClass: (count) => (count > 1 ? "grid-cols-2" : "grid-cols-1"),
  },
};

type PartnerColumn = {
  id: string;
  tierKey: SponsorTier;
  label: string;
  accent: string;
  sponsors: PublicSponsor[];
};

const CUSTOM_PARTNER_ACCENTS = ["#665869", "#7d4e57", "#2b5c6b", "#4e6b3d"] as const;

function partnerGridLayout(count: number): { wrapperClass: string; cellClass: string } {
  if (count === 1) {
    return {
      wrapperClass: "grid grid-cols-1 overflow-hidden rounded-rasa border border-line bg-white",
      cellClass: "p-6 sm:p-8",
    };
  }
  if (count === 2) {
    return {
      wrapperClass:
        "grid grid-cols-1 gap-px overflow-hidden rounded-rasa border border-line bg-line sm:grid-cols-2",
      cellClass: "bg-white p-6 sm:p-8",
    };
  }
  if (count === 3) {
    return {
      wrapperClass:
        "grid grid-cols-1 gap-px overflow-hidden rounded-rasa border border-line bg-line md:grid-cols-3",
      cellClass: "bg-white p-6 sm:p-8",
    };
  }
  if (count === 4) {
    return {
      wrapperClass:
        "grid grid-cols-1 gap-px overflow-hidden rounded-rasa border border-line bg-line sm:grid-cols-2 lg:grid-cols-4",
      cellClass: "bg-white p-6 sm:p-8",
    };
  }
  return {
    wrapperClass: "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3",
    cellClass: "rounded-rasa border border-line bg-white p-6 sm:p-8",
  };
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

  let kind: SponsorTier | "TRAVEL" | "FOOD" | "MEDIA" = tier;
  if (tier === "CUSTOM_PARTNER") {
    const lower = label.toLowerCase();
    if (/travel|transport|flight|air|cab|mobility/.test(lower)) kind = "TRAVEL";
    else if (/food|drink|beverage|culinary|dining|cater/.test(lower)) kind = "FOOD";
    else if (/media|press|radio|broadcast|digital|social/.test(lower)) kind = "MEDIA";
    else if (/hospitality|hotel|stay|resort/.test(lower)) kind = "HOSPITALITY_PARTNER";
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
    default:
      return (
        <svg {...shared}>
          <circle cx="12" cy="9" r="5" />
          <path d="M9 13.5V21l3-1.8 3 1.8v-7.5" />
        </svg>
      );
  }
}

function TierHeading({
  tier,
  label,
  accent,
}: {
  tier: SponsorTier;
  label: string;
  accent: string;
}) {
  return (
    <div className="mb-5 flex items-center justify-center gap-2 text-center">
      <span className="inline-flex shrink-0 items-center" style={{ color: accent }}>
        <TierIcon tier={tier} label={label} />
      </span>
      <h3 className="font-lab text-[0.95rem] font-semibold uppercase tracking-[0.09em] text-plum">
        {label}
      </h3>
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

  const grouped = useMemo(() => {
    if (!sponsors) return [];
    return SPONSOR_TIERS.map((tier) => ({
      ...tier,
      sponsors: sponsors.filter((s) => s.tier === tier.key),
    })).filter((group) => group.sponsors.length > 0);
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

    const customCols: PartnerColumn[] = Array.from(customBuckets.entries()).map(
      ([normKey, bucket], index) => ({
        id: `custom-${normKey}`,
        tierKey: "CUSTOM_PARTNER",
        label: bucket.label,
        accent: CUSTOM_PARTNER_ACCENTS[index % CUSTOM_PARTNER_ACCENTS.length],
        sponsors: bucket.sponsors,
      }),
    );

    return [...presetCols, ...customCols];
  }, [sponsors]);

  if (sponsors === null) {
    return (
      <div className="rounded-rasa border border-line bg-white p-6 text-sm text-muted">
        Loading sponsors…
      </div>
    );
  }

  if (grouped.length === 0 && partnerColumns.length === 0) {
    return (
      <div className="rounded-rasa border border-line bg-white p-6 text-sm text-muted">
        Sponsors will be announced soon.
      </div>
    );
  }

  const partnerLayout = partnerGridLayout(partnerColumns.length);

  return (
    <div className="space-y-6">
      {grouped.length > 0 ? (
        <div className="divide-y divide-line overflow-hidden rounded-rasa border border-line bg-white">
          {grouped.map((group) => {
            const scale = TIER_SCALE[group.key];
            return (
              <div key={group.key} className="p-6 sm:p-8">
                <TierHeading tier={group.key} label={group.label} accent={group.accent} />

                <div className={`grid items-center gap-6 sm:gap-10 ${scale.gridClass(group.sponsors.length)}`}>
                  {group.sponsors.map((sponsor) => {
                    const src = resolveSponsorLogoUrl(sponsor.logoUrl);
                    if (!src) return null;
                    return (
                      <div
                        key={sponsor.id}
                        className={`flex w-full items-center justify-center px-2 ${scale.boxClass}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src}
                          alt={`${sponsor.name} — ${group.label}`}
                          loading="lazy"
                          className={`block h-auto w-auto object-contain ${scale.logoClass}`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {partnerColumns.length > 0 ? (
        <div className={partnerLayout.wrapperClass}>
          {partnerColumns.map((col) => {
            const scale = TIER_SCALE[col.tierKey];
            return (
              <div key={col.id} className={partnerLayout.cellClass}>
                <TierHeading tier={col.tierKey} label={col.label} accent={col.accent} />

                <div className={`grid items-center gap-6 ${scale.gridClass(col.sponsors.length)}`}>
                  {col.sponsors.map((sponsor) => {
                    const src = resolveSponsorLogoUrl(sponsor.logoUrl);
                    if (!src) return null;
                    return (
                      <div
                        key={sponsor.id}
                        className={`flex w-full items-center justify-center px-2 ${scale.boxClass}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src}
                          alt={`${sponsor.name} — ${col.label}`}
                          loading="lazy"
                          className={`block h-auto w-auto object-contain ${scale.logoClass}`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
