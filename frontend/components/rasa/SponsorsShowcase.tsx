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
                <div className="mb-5 flex items-center gap-2.5">
                  <span
                    className="inline-block size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: group.accent }}
                    aria-hidden="true"
                  />
                  <h3 className="font-lab text-[0.95rem] font-semibold uppercase tracking-[0.09em] text-plum">
                    {group.label}
                  </h3>
                </div>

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
                <div className="mb-5 flex items-center gap-2.5">
                  <span
                    className="inline-block size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: col.accent }}
                    aria-hidden="true"
                  />
                  <h3 className="font-lab text-[0.95rem] font-semibold uppercase tracking-[0.09em] text-plum">
                    {col.label}
                  </h3>
                </div>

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
